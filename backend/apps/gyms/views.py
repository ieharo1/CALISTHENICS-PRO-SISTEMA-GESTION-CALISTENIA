"""Configuración del gimnasio, personas, panel del dueño e inicio del socio."""

import csv
from datetime import timedelta
from decimal import Decimal

from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncDate, TruncMonth
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import generics, mixins, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.access import PERMISSIONS, EDITABLE_ROLES, HasPerm, has_perm, role_permissions
from apps.core.audit import audit, diff
from apps.core.permissions import IsGymMember, IsGymStaff
from apps.core.tenancy import GymScopedMixin
from apps.memberships.selectors import (
    MEMBER_STATUSES,
    annotate_membership_status,
    current_subscription,
    filter_by_membership_status,
    latest_subscription,
)

from .models import Branch, Gym, GymMember, Invitation
from .serializers import (
    BranchSerializer,
    GymSettingsSerializer,
    InvitationSerializer,
    MemberDetailSerializer,
    MemberListSerializer,
    MyMembershipSerializer,
)
from .services import create_gym_with_owner


class GymSettingsView(GymScopedMixin, generics.RetrieveUpdateAPIView):
    serializer_class = GymSettingsSerializer

    def get_permissions(self):
        if self.request.method in permissions.SAFE_METHODS:
            return [IsGymMember()]
        return [HasPerm("settings.manage")()]

    def get_object(self):
        return self.gym

    def perform_update(self, serializer):
        changes = diff(self.gym, serializer.validated_data)
        serializer.save()
        if changes:
            audit(self.request, "settings.update", "Cambió los ajustes del gimnasio", self.gym, changes)


class RegenerateJoinCodeView(GymScopedMixin, APIView):
    permission_classes = [HasPerm("settings.manage")]

    def post(self, request):
        code = self.gym.regenerate_join_code()
        audit(request, "settings.join_code", "Cambió el código para socios", self.gym)
        return Response({"join_code": code})


class NewGymView(APIView):
    """Un usuario existente abre otro gimnasio (por ejemplo, una segunda sede)."""

    def post(self, request):
        name = (request.data.get("name") or "").strip()
        if not name:
            return Response({"error": True, "message": "El nombre es obligatorio."}, status=400)
        gym = create_gym_with_owner(
            owner=request.user, name=name, city=request.data.get("city", ""), country=request.data.get("country") or "Ecuador"
        )
        membership = gym.members.get(user=request.user)
        return Response(MyMembershipSerializer(membership).data, status=status.HTTP_201_CREATED)


class MemberViewSet(GymScopedMixin, viewsets.ModelViewSet):
    """Socios y equipo del gimnasio.

    Filtros: ``role`` (o ``team=1`` para todo el equipo), ``status`` (active, expiring, expired,
    frozen, none, current), ``trainer``, ``search`` y ``is_active``.
    """

    search_fields = ["user__first_name", "user__last_name", "user__email", "code", "user__phone", "id_number"]
    ordering_fields = ["user__first_name", "joined_on", "membership_end", "code"]
    filterset_fields = []

    def get_permissions(self):
        if self.action in ("list", "retrieve", "export"):
            return [HasPerm("members.view")()]
        if self.action in ("destroy", "reactivate"):
            return [HasPerm("members.delete")()]
        return [HasPerm("members.edit")()]

    def get_serializer_class(self):
        return MemberListSerializer if self.action == "list" else MemberDetailSerializer

    def _check_team_change(self, role=None, instance=None):
        """Tocar a alguien del equipo o dar un rol del equipo pide el permiso de equipo."""
        touches_team = (role and role != GymMember.Role.MEMBER) or (instance is not None and instance.is_staff)
        if touches_team and not has_perm(self.membership, "team.manage"):
            raise PermissionDenied("Tu rol no puede administrar al equipo.")

    def get_queryset(self):
        if self.gym is None:
            return GymMember.objects.none()
        qs = GymMember.objects.filter(gym=self.gym).select_related("user", "trainer__user")
        qs = annotate_membership_status(qs, notice_days=self.gym.expiring_notice_days)
        params = self.request.query_params
        if params.get("team") in ("1", "true"):
            qs = qs.filter(role__in=GymMember.STAFF_ROLES)
        elif params.get("role"):
            qs = qs.filter(role=params["role"])
        elif self.action == "list":
            qs = qs.filter(role=GymMember.Role.MEMBER)
        if params.get("is_active", "true") in ("true", "1"):
            qs = qs.filter(is_active=True)
        elif params.get("is_active") in ("false", "0"):
            qs = qs.filter(is_active=False)
        if params.get("status"):
            qs = filter_by_membership_status(qs, params["status"])
        if params.get("trainer"):
            qs = qs.filter(trainer_id=params["trainer"])
        if params.get("mine") in ("1", "true"):
            qs = qs.filter(trainer=self.membership)
        if params.get("vip") in ("1", "true"):
            qs = qs.filter(is_vip=True)
        if params.get("team") not in ("1", "true") and self.action in ("list", "export"):
            qs = self.filter_by_branch(qs, "home_branch", include_unassigned=self.branch is None)
        return qs.select_related("home_branch").prefetch_related("branches")

    def perform_create(self, serializer):
        self._check_team_change(role=serializer.validated_data.get("role"))
        member = serializer.save(gym=self.gym)
        if member.home_branch is None and self.branch is not None and member.role == GymMember.Role.MEMBER:
            member.home_branch = self.branch
            member.save(update_fields=["home_branch"])
        audit(self.request, "member.create", f"Registró a {member.user.get_full_name()} ({member.get_role_display()})", member)

    def perform_update(self, serializer):
        instance = serializer.instance
        self._check_team_change(role=serializer.validated_data.get("role"), instance=instance)
        changes = diff(instance, serializer.validated_data)
        member = serializer.save()
        audit(self.request, "member.update", f"Editó la ficha de {member.user.get_full_name()}", member, changes)

    def perform_destroy(self, instance):
        if instance.user_id == self.request.user.id:
            raise PermissionDenied("No puedes darte de baja a ti mismo.")
        if instance.role == GymMember.Role.OWNER and self.membership.role != GymMember.Role.OWNER:
            raise PermissionDenied("Solo el dueño puede dar de baja a otro dueño.")
        self._check_team_change(instance=instance)
        instance.is_active = False
        instance.save(update_fields=["is_active", "updated_at"])
        audit(self.request, "member.deactivate", f"Dio de baja a {instance.user.get_full_name()}", instance)

    def retrieve(self, request, *args, **kwargs):
        member = self.get_object()
        data = self.get_serializer(member).data
        from apps.memberships.serializers import SubscriptionSerializer

        latest = latest_subscription(member)
        data["subscription"] = SubscriptionSerializer(latest).data if latest else None
        last = member.checkins.order_by("-checked_in_at").first()
        data["last_checkin"] = last.checked_in_at if last else None
        data["checkins_30d"] = member.checkins.filter(checked_in_at__gte=timezone.now() - timedelta(days=30)).count()
        invite = member.invitations.order_by("-created_at").first()
        data["invitation"] = InvitationSerializer(invite).data if invite and invite.is_valid else None
        return Response(data)

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        member = serializer.instance
        data = self.get_serializer(member).data
        invite = member.invitations.order_by("-created_at").first()
        data["invitation"] = InvitationSerializer(invite).data if invite else None
        return Response(data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def invite(self, request, pk=None):
        """Genera un enlace nuevo para que la persona cree su contraseña."""
        member = self.get_object()
        if member.user.email.endswith("@sin-correo.local"):
            return Response(
                {"error": True, "message": "Agrega un correo a esta persona antes de invitarla."}, status=400
            )
        if member.user.has_usable_password():
            return Response({"error": True, "message": "Esta persona ya tiene acceso con su correo."}, status=400)
        member.invitations.filter(accepted_at__isnull=True).update(expires_at=timezone.now())
        invite = Invitation.objects.create(member=member, created_by=request.user)
        return Response(InvitationSerializer(invite).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def reactivate(self, request, pk=None):
        member = GymMember.objects.get(gym=self.gym, pk=pk)
        member.is_active = True
        member.save(update_fields=["is_active", "updated_at"])
        audit(request, "member.reactivate", f"Reactivó a {member.user.get_full_name()}", member)
        return Response({"message": "Persona reactivada."})

    @action(detail=False, methods=["get"])
    def export(self, request):
        qs = self.filter_queryset(self.get_queryset())
        response = HttpResponse(content_type="text/csv; charset=utf-8")
        response["Content-Disposition"] = f'attachment; filename="socios-{self.gym.slug}.csv"'
        response.write("\ufeff")
        writer = csv.writer(response)
        writer.writerow(["Código", "Nombre", "Apellido", "Correo", "Teléfono", "Rol", "Sede", "Estado", "VIP", "Vence", "Ingreso"])
        for m in qs:
            email = "" if m.user.email.endswith("@sin-correo.local") else m.user.email
            writer.writerow([
                m.code, m.user.first_name, m.user.last_name, email, m.user.phone, m.get_role_display(),
                m.home_branch.name if m.home_branch else "", MEMBER_STATUSES.get(m.membership_status, ""),
                "Sí" if m.is_vip else "", m.membership_end or "", m.joined_on,
            ])
        return response


class MyGymProfileView(GymScopedMixin, generics.RetrieveUpdateAPIView):
    """La ficha propia del socio en el gimnasio activo (objetivos, contacto de emergencia, meta de peso)."""

    permission_classes = [IsGymMember]
    serializer_class = MemberDetailSerializer

    def get_object(self):
        return annotate_membership_status(GymMember.objects.filter(pk=self.membership.pk)).select_related("user").get()

    def update(self, request, *args, **kwargs):
        allowed = {
            "birth_date", "gender", "emergency_contact", "emergency_phone", "medical_notes", "goals",
            "weight_goal_kg", "weekly_goal", "first_name", "last_name", "phone", "height_cm", "home_branch_id",
        }
        data = {k: v for k, v in request.data.items() if k in allowed}
        serializer = self.get_serializer(self.get_object(), data=data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class MemberHomeView(GymScopedMixin, APIView):
    """Todo lo que el socio ve al abrir la app: plan de hoy, semana, racha, peso y membresía."""

    permission_classes = [IsGymMember]

    def get(self, request):
        from apps.classes.serializers import BookingSerializer
        from apps.memberships.serializers import SubscriptionSerializer
        from apps.progress.services import weight_summary
        from apps.routines.services import week_plan
        from apps.workouts.services import streaks

        member = self.membership
        today = timezone.localdate()
        sub = current_subscription(member) or latest_subscription(member)
        bookings = member.bookings.filter(date__gte=today, status="booked").select_related("gym_class", "gym_class__trainer__user")[:3]
        month_start = today.replace(day=1)
        return Response({
            "member": MemberDetailSerializer(
                annotate_membership_status(GymMember.objects.filter(pk=member.pk)).select_related("user").get(),
                context=self.get_serializer_context() if hasattr(self, "get_serializer_context") else {},
            ).data,
            "subscription": SubscriptionSerializer(sub).data if sub else None,
            "week": week_plan(member, today),
            "streak": streaks(member, today),
            "weight": weight_summary(member, days=90),
            "bookings": BookingSerializer(bookings, many=True).data,
            "checkins_this_month": member.checkins.filter(checked_in_at__date__gte=month_start).count(),
        })

    def get_serializer_context(self):
        return {"request": self.request, "gym": self.gym, "membership": self.membership}


class DashboardView(GymScopedMixin, APIView):
    """Panel del gimnasio, por sede o de todas. Sin permiso de ingresos no muestra dinero."""

    permission_classes = [HasPerm("reports.view")]

    def get(self, request):
        from apps.attendance.models import CheckIn
        from apps.classes.models import ClassBooking, GymClass
        from apps.memberships.models import Payment, Plan, Subscription
        from apps.workouts.models import WorkoutSession

        gym = self.gym
        today = timezone.localdate()
        now = timezone.now()
        month_start = today.replace(day=1)
        members = self.filter_by_branch(
            GymMember.objects.filter(gym=gym, role=GymMember.Role.MEMBER, is_active=True), "home_branch",
            include_unassigned=self.branch is None,
        )
        annotated = annotate_membership_status(members, notice_days=gym.expiring_notice_days)
        status_counts = {k: 0 for k in MEMBER_STATUSES}
        for row in annotated.values("membership_status").annotate(n=Count("id")):
            status_counts[row["membership_status"]] = row["n"]

        expiring = (
            annotated.filter(membership_status="expiring").select_related("user").order_by("membership_end")[:6]
        )
        checkins = self.filter_by_branch(CheckIn.objects.filter(gym=gym), include_unassigned=self.branch is None)
        start_30 = today - timedelta(days=29)
        daily = {
            row["day"]: row["n"]
            for row in checkins.filter(checked_in_at__date__gte=start_30)
            .annotate(day=TruncDate("checked_in_at"))
            .values("day")
            .annotate(n=Count("id"))
        }
        checkins_series = [
            {"date": (start_30 + timedelta(days=i)).isoformat(), "count": daily.get(start_30 + timedelta(days=i), 0)}
            for i in range(30)
        ]
        hours = [0] * 24
        for row in checkins.filter(checked_in_at__gte=now - timedelta(days=30)).values_list("checked_in_at", flat=True):
            hours[timezone.localtime(row).hour] += 1

        weekday = today.weekday()
        classes_today = []
        classes_qs = self.filter_by_branch(GymClass.objects.filter(gym=gym, weekday=weekday, is_active=True), include_unassigned=True)
        for c in classes_qs.select_related("trainer__user", "branch").order_by("start_time"):
            booked = ClassBooking.objects.filter(gym_class=c, date=today).exclude(status="cancelled").count()
            classes_today.append({
                "id": c.id, "name": c.name, "start_time": c.start_time.strftime("%H:%M"), "capacity": c.capacity,
                "booked": booked, "trainer": c.trainer.user.get_full_name() if c.trainer else None, "color": c.color,
                "branch": c.branch.name if c.branch else None,
            })

        recent = checkins.select_related("member__user").order_by("-checked_in_at")[:8]
        data = {
            "gym": {"name": gym.name, "currency": gym.currency},
            "members": {
                "total": members.count(),
                "new_this_month": members.filter(joined_on__gte=month_start).count(),
                "by_status": status_counts,
            },
            "checkins": {
                "today": checkins.filter(checked_in_at__date=today).count(),
                "week": checkins.filter(checked_in_at__date__gte=today - timedelta(days=6)).count(),
                "series": checkins_series,
                "by_hour": hours,
                "recent": [
                    {"id": c.id, "member_id": c.member_id, "name": c.member.user.get_full_name(), "initials": c.member.user.initials, "at": c.checked_in_at}
                    for c in recent
                ],
            },
            "expiring": [
                {"id": m.id, "name": m.user.get_full_name(), "code": m.code, "phone": m.user.phone, "end": m.membership_end,
                 "days_left": (m.membership_end - today).days}
                for m in expiring
            ],
            "classes_today": classes_today,
            "workouts_week": WorkoutSession.objects.filter(gym=gym, date__gte=today - timedelta(days=6), finished_at__isnull=False).count(),
            "team": GymMember.objects.filter(gym=gym, role__in=GymMember.STAFF_ROLES, is_active=True).count(),
        }
        branches = list(Branch.objects.filter(gym=gym, is_active=True))
        if self.branch is None and len(branches) > 1:
            allowed = self.membership.allowed_branch_ids()
            rows = []
            for b in branches:
                if allowed is not None and b.id not in allowed:
                    continue
                b_members = annotate_membership_status(
                    GymMember.objects.filter(gym=gym, role=GymMember.Role.MEMBER, is_active=True, home_branch=b),
                    notice_days=gym.expiring_notice_days,
                )
                row = {
                    "id": b.id, "name": b.name, "color": b.color,
                    "members": b_members.count(),
                    "active": filter_by_membership_status(b_members, "current").count(),
                    "checkins_today": CheckIn.objects.filter(gym=gym, branch=b, checked_in_at__date=today).count(),
                    "checkins_30d": CheckIn.objects.filter(gym=gym, branch=b, checked_in_at__date__gte=start_30).count(),
                }
                if has_perm(self.membership, "revenue.view"):
                    row["revenue_month"] = float(Payment.objects.filter(gym=gym, branch=b, paid_on__gte=month_start).aggregate(t=Sum("amount"))["t"] or 0)
                rows.append(row)
            data["branches"] = rows
        data["branch"] = {"id": self.branch.id, "name": self.branch.name} if self.branch else None
        if has_perm(self.membership, "revenue.view"):
            payments = self.filter_by_branch(Payment.objects.filter(gym=gym), include_unassigned=self.branch is None)
            six = (month_start - timedelta(days=150)).replace(day=1)
            monthly = {
                row["m"].date() if hasattr(row["m"], "date") else row["m"]: row["total"]
                for row in payments.filter(paid_on__gte=six).annotate(m=TruncMonth("paid_on")).values("m").annotate(total=Sum("amount"))
            }
            months = []
            cursor = six
            for _ in range(6):
                months.append({"month": cursor.isoformat(), "total": float(monthly.get(cursor, Decimal("0")) or 0)})
                cursor = (cursor + timedelta(days=32)).replace(day=1)
            subs_scope = self.filter_by_branch(Subscription.objects.filter(gym=gym), "member__home_branch", include_unassigned=self.branch is None)
            active_subs = subs_scope.filter(status="active", start_date__lte=today, end_date__gte=today)
            plan_mix = list(
                active_subs.values("plan__name", "plan__color").annotate(n=Count("id")).order_by("-n")
            )
            pending = Decimal("0")
            for s in subs_scope.filter(end_date__gte=today - timedelta(days=60)).exclude(status="cancelled").annotate(_paid=Sum("payments__amount")):
                pending += s.balance
            data["revenue"] = {
                "this_month": float(payments.filter(paid_on__gte=month_start).aggregate(t=Sum("amount"))["t"] or 0),
                "today": float(payments.filter(paid_on=today).aggregate(t=Sum("amount"))["t"] or 0),
                "pending": float(pending),
                "monthly": months,
                "plan_mix": [{"plan": p["plan__name"], "color": p["plan__color"], "count": p["n"]} for p in plan_mix],
            }
            data["plans_active"] = Plan.objects.filter(gym=gym, is_active=True).count()
        return Response(data)


class BranchViewSet(GymScopedMixin, viewsets.ModelViewSet):
    """Sedes del gimnasio. Todos las ven; crear y editar pide permiso de sedes."""

    serializer_class = BranchSerializer
    pagination_class = None

    def get_permissions(self):
        if self.request.method in permissions.SAFE_METHODS:
            return [IsGymMember()]
        return [HasPerm("branches.manage")()]

    def get_queryset(self):
        if self.gym is None:
            return Branch.objects.none()
        qs = Branch.objects.filter(gym=self.gym)
        if self.request.query_params.get("all") not in ("1", "true"):
            qs = qs.filter(is_active=True)
        return qs.annotate(
            members_count=Count("home_members", filter=Q(home_members__is_active=True, home_members__role="member"), distinct=True)
        )

    def list(self, request, *args, **kwargs):
        rows = []
        for b in self.get_queryset():
            data = BranchSerializer(b, context=self.get_serializer_context()).data
            data["members_count"] = b.members_count
            rows.append(data)
        return Response(rows)

    def _ensure_single_main(self, branch):
        if branch.is_main:
            Branch.objects.filter(gym=self.gym).exclude(pk=branch.pk).update(is_main=False)
        elif not Branch.objects.filter(gym=self.gym, is_main=True).exists():
            branch.is_main = True
            branch.save(update_fields=["is_main"])

    def perform_create(self, serializer):
        branch = serializer.save(gym=self.gym)
        self._ensure_single_main(branch)
        audit(self.request, "branch.create", f"Creó la sede {branch.name}", branch)

    def perform_update(self, serializer):
        changes = diff(serializer.instance, serializer.validated_data)
        branch = serializer.save()
        self._ensure_single_main(branch)
        audit(self.request, "branch.update", f"Editó la sede {branch.name}", branch, changes)

    def perform_destroy(self, instance):
        # Las sedes no se borran: se desactivan para conservar el historial.
        if Branch.objects.filter(gym=self.gym, is_active=True).count() <= 1:
            raise PermissionDenied("El gimnasio necesita al menos una sede activa.")
        instance.is_active = False
        instance.is_main = False
        instance.save(update_fields=["is_active", "is_main", "updated_at"])
        self._ensure_single_main(Branch.objects.filter(gym=self.gym, is_active=True).first())
        audit(self.request, "branch.deactivate", f"Desactivó la sede {instance.name}", instance)


class RolePermissionsView(GymScopedMixin, APIView):
    """Matriz de permisos por rol del gimnasio. Cambiarla pide permiso de ajustes."""

    def get_permissions(self):
        if self.request.method in permissions.SAFE_METHODS:
            return [IsGymStaff()]
        from apps.core.permissions import IsGymOwner

        return [IsGymOwner()]

    def get(self, request):
        return Response({
            "permissions": [{"key": k, "group": g, "label": l} for k, g, l in PERMISSIONS],
            "roles": [
                {"role": r, "label": GymMember.Role(r).label, "editable": r in EDITABLE_ROLES, "permissions": sorted(role_permissions(self.gym, r))}
                for r in ["owner", "admin", "reception", "trainer"]
            ],
        })

    def put(self, request):
        from apps.core.access import PERMISSION_KEYS

        incoming = request.data.get("roles") or {}
        current = dict(self.gym.role_permissions or {})
        changes = {}
        for role, keys in incoming.items():
            if role not in EDITABLE_ROLES or not isinstance(keys, list):
                continue
            clean = sorted({k for k in keys if k in PERMISSION_KEYS})
            before = sorted(role_permissions(self.gym, role))
            if before != clean:
                changes[role] = {"agregados": sorted(set(clean) - set(before)), "quitados": sorted(set(before) - set(clean))}
            current[role] = clean
        self.gym.role_permissions = current
        self.gym.save(update_fields=["role_permissions", "updated_at"])
        if changes:
            audit(request, "permissions.update", "Cambió los permisos de los roles", self.gym, changes)
        return self.get(request)

    def delete(self, request):
        self.gym.role_permissions = {}
        self.gym.save(update_fields=["role_permissions", "updated_at"])
        audit(request, "permissions.reset", "Volvió a los permisos de fábrica", self.gym)
        return self.get(request)
