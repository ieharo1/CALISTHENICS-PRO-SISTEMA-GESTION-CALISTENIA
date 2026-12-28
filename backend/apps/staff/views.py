from datetime import date, timedelta

from django.db.models import Prefetch
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.access import HasPerm, has_perm
from apps.core.audit import audit, diff
from apps.core.permissions import IsGymStaff
from apps.core.tenancy import GymScopedMixin
from apps.core.viewsets import GymModelViewSet

from .models import Employee, Shift, TimeEntry
from .serializers import EmployeeSerializer, ShiftSerializer, TimeEntrySerializer
from .services import clock, late_minutes, open_entry, summary


def _range(params):
    today = timezone.localdate()
    try:
        start = date.fromisoformat(params.get("from")) if params.get("from") else today.replace(day=1)
        end = date.fromisoformat(params.get("to")) if params.get("to") else today
    except ValueError:
        raise ValidationError({"detail": "Fechas inválidas."})
    if end < start:
        raise ValidationError({"to": "La fecha final debe ser después de la inicial."})
    return start, min(end, start + timedelta(days=370))


class EmployeeViewSet(GymModelViewSet):
    model = Employee
    serializer_class = EmployeeSerializer
    filterset_fields = ["position", "is_active", "contract"]
    search_fields = ["first_name", "last_name", "id_number", "email"]

    def get_permissions(self):
        if self.action in ("list", "retrieve", "clock"):
            return [IsGymStaff()]
        return [HasPerm("staff.manage")()]

    def get_base_queryset(self):
        qs = Employee.objects.select_related("branch", "member__user").prefetch_related(
            "shifts__branch", Prefetch("time_entries", queryset=TimeEntry.objects.filter(clock_out__isnull=True), to_attr="open_entries"))
        if self.action in ("list", "retrieve") and not (has_perm(self.membership, "staff.manage") or has_perm(self.membership, "staff.attendance")):
            qs = qs.filter(member=self.membership)
        if self.request.query_params.get("all") != "1" and self.action == "list":
            qs = qs.filter(is_active=True)
        return self.filter_by_branch(qs, include_unassigned=True)

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx["can_pay"] = has_perm(self.membership, "staff.manage") and has_perm(self.membership, "revenue.view")
        return ctx

    def perform_create(self, serializer):
        emp = serializer.save(gym=self.gym)
        audit(self.request, "employee.create", f"Agregó a {emp.full_name} al personal ({emp.get_position_display()})", emp)

    def perform_update(self, serializer):
        changes = diff(serializer.instance, serializer.validated_data)
        emp = serializer.save()
        audit(self.request, "employee.update", f"Editó la ficha de personal de {emp.full_name}", emp, changes)

    def destroy(self, request, *args, **kwargs):
        emp = self.get_object()
        if emp.time_entries.exists():
            emp.is_active = False
            emp.save(update_fields=["is_active", "updated_at"])
            audit(request, "employee.deactivate", f"Dio de baja a {emp.full_name} del personal", emp)
            return Response({"detail": "Tiene marcaciones, así que quedó inactivo para conservar el historial."})
        audit(request, "employee.delete", f"Borró la ficha de personal de {emp.full_name}", emp)
        emp.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["post"])
    def clock(self, request, pk=None):
        emp = self.get_object()
        own = emp.member_id == self.membership.id
        if not own and not has_perm(self.membership, "staff.attendance"):
            raise PermissionDenied("Tu rol no puede marcar la asistencia de otras personas.")
        if not emp.is_active:
            raise ValidationError({"detail": f"{emp.full_name} está inactivo."})
        entry, kind = clock(emp, branch=self.branch or emp.branch, by=request.user,
                            source=TimeEntry.Source.SELF if own else TimeEntry.Source.DESK)
        verb = "entrada" if kind == "in" else "salida"
        if not own:
            audit(request, f"staff.clock_{kind}", f"Marcó la {verb} de {emp.full_name}", entry)
        late = f", con {entry.late_minutes} min de atraso" if kind == "in" and entry.late_minutes else ""
        return Response({"kind": kind, "message": f"{verb.capitalize()} de {emp.first_name} registrada{late}.",
                         "entry": TimeEntrySerializer(entry).data})

    @action(detail=False, methods=["get"])
    def summary(self, request):
        if not has_perm(self.membership, "staff.manage"):
            raise PermissionDenied("Tu rol no puede ver el resumen del personal.")
        start, end = _range(request.query_params)
        emps = list(self.get_base_queryset())
        rows = summary(emps, start, end)
        if not self.get_serializer_context()["can_pay"]:
            for r in rows:
                r.pop("estimated_pay", None)
        today = timezone.localdate()
        return Response({"from": start, "to": end, "rows": rows,
                         "on_shift": sum(1 for e in emps if getattr(e, "open_entries", None)),
                         "scheduled_today": sum(1 for e in emps if any(s.weekday == today.weekday() for s in e.shifts.all())),
                         "late_today": TimeEntry.objects.filter(employee__in=emps, clock_in__date=today, late_minutes__gt=0).count()})


class ShiftViewSet(GymModelViewSet):
    model = Shift
    serializer_class = ShiftSerializer
    filterset_fields = ["employee", "weekday"]
    pagination_class = None

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [IsGymStaff()]
        return [HasPerm("staff.manage")()]

    def get_base_queryset(self):
        qs = Shift.objects.select_related("employee", "branch").filter(employee__is_active=True)
        return self.filter_by_branch(qs, include_unassigned=True)

    def perform_create(self, serializer):
        s = serializer.save(gym=self.gym)
        audit(self.request, "shift.create", f"Agregó un turno a {s.employee.full_name}", s)

    def perform_update(self, serializer):
        s = serializer.save()
        audit(self.request, "shift.update", f"Cambió un turno de {s.employee.full_name}", s)

    def perform_destroy(self, instance):
        audit(self.request, "shift.delete", f"Quitó un turno de {instance.employee.full_name}", instance)
        instance.delete()


class TimeEntryViewSet(GymModelViewSet):
    model = TimeEntry
    serializer_class = TimeEntrySerializer
    filterset_fields = ["employee", "source"]
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [IsGymStaff()]
        return [HasPerm("staff.manage")()]

    def get_base_queryset(self):
        qs = TimeEntry.objects.select_related("employee", "branch")
        if not (has_perm(self.membership, "staff.manage") or has_perm(self.membership, "staff.attendance")):
            qs = qs.filter(employee__member=self.membership)
        p = self.request.query_params
        if p.get("from") or p.get("to"):
            start, end = _range(p)
            qs = qs.filter(clock_in__date__range=(start, end))
        return self.filter_by_branch(qs, include_unassigned=True)

    def perform_create(self, serializer):
        emp = serializer.validated_data["employee"]
        e = serializer.save(gym=self.gym, source=TimeEntry.Source.MANUAL, recorded_by=self.request.user,
                            late_minutes=late_minutes(emp, serializer.validated_data["clock_in"]))
        audit(self.request, "timeentry.create", f"Registró a mano una marcación de {emp.full_name}", e)

    def perform_update(self, serializer):
        changes = diff(serializer.instance, serializer.validated_data)
        e = serializer.save(source=TimeEntry.Source.MANUAL)
        audit(self.request, "timeentry.update", f"Corrigió una marcación de {e.employee.full_name}", e, changes)

    def perform_destroy(self, instance):
        audit(self.request, "timeentry.delete", f"Borró una marcación de {instance.employee.full_name}", instance)
        instance.delete()


class MyShiftView(GymScopedMixin, APIView):
    """Para el equipo con ficha de personal: sus turnos, su marcación abierta y marcar entrada o salida."""

    permission_classes = [IsGymStaff]

    def _emp(self):
        return Employee.objects.filter(member=self.membership, is_active=True).prefetch_related("shifts__branch").first()

    def get(self, request):
        emp = self._emp()
        if emp is None:
            return Response({"employee": None})
        start = timezone.localdate() - timedelta(days=timezone.localdate().weekday())
        week = summary([emp], start, start + timedelta(days=6))[0]
        entry = open_entry(emp)
        return Response({"employee": {"id": emp.id, "name": emp.full_name, "position": emp.get_position_display()},
                         "open": TimeEntrySerializer(entry).data if entry else None,
                         "shifts": ShiftSerializer(emp.shifts.all(), many=True).data, "week": week,
                         "recent": TimeEntrySerializer(emp.time_entries.all()[:7], many=True).data})

    def post(self, request):
        emp = self._emp()
        if emp is None:
            raise ValidationError({"detail": "Tu cuenta no tiene ficha de personal. Pídesela al dueño."})
        entry, kind = clock(emp, branch=self.branch or emp.branch, by=request.user, source=TimeEntry.Source.SELF)
        return Response({"kind": kind, "entry": TimeEntrySerializer(entry).data})
