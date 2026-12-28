from datetime import date as date_cls
from datetime import timedelta

from django.db.models import Count
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from apps.attendance.models import CheckIn
from apps.core.access import HasPerm
from apps.core.audit import audit
from apps.core.viewsets import GymModelViewSet

from .models import ClassBooking, GymClass, WaitlistEntry
from .serializers import BookingSerializer, GymClassSerializer, WaitlistSerializer
from .waitlist import position, promote


class GymClassViewSet(GymModelViewSet):
    model = GymClass
    serializer_class = GymClassSerializer
    permission_classes = [HasPerm("classes.manage", read_for_members=True)]
    pagination_class = None
    filterset_fields = ["weekday", "trainer", "is_active", "branch"]

    def get_base_queryset(self):
        qs = GymClass.objects.select_related("trainer__user", "branch")
        if not self.is_staff_role:
            qs = qs.filter(is_active=True)
        return self.filter_by_branch(qs, include_unassigned=True)

    def perform_create(self, serializer):
        c = serializer.save(gym=self.gym)
        if c.branch is None and self.branch is not None:
            c.branch = self.branch
            c.save(update_fields=["branch"])
        audit(self.request, "class.create", f"Creó la clase {c.name}", c)

    def perform_update(self, serializer):
        c = serializer.save()
        audit(self.request, "class.update", f"Editó la clase {c.name}", c)

    def perform_destroy(self, instance):
        audit(self.request, "class.delete", f"Borró la clase {instance.name}", instance)
        instance.delete()

    @action(detail=False, methods=["get"])
    def week(self, request):
        """Horario de la semana con cupos y si el socio ya reservó. ``?start=AAAA-MM-DD``."""
        try:
            start = date_cls.fromisoformat(request.query_params["start"])
        except (KeyError, ValueError):
            today = timezone.localdate()
            start = today - timedelta(days=today.weekday())
        start = start - timedelta(days=start.weekday())
        end = start + timedelta(days=6)
        classes = list(self.get_queryset().filter(is_active=True))
        bookings = ClassBooking.objects.filter(gym=self.gym, date__range=(start, end)).exclude(status="cancelled")
        counts = {(r["gym_class"], r["date"]): r["n"] for r in bookings.values("gym_class", "date").annotate(n=Count("id"))}
        mine = {
            (b.gym_class_id, b.date): b.id for b in bookings.filter(member=self.membership)
        }
        waiting = WaitlistEntry.objects.filter(gym=self.gym, date__range=(start, end), status="waiting")
        wait_counts = {(r["gym_class"], r["date"]): r["n"] for r in waiting.values("gym_class", "date").annotate(n=Count("id"))}
        my_wait = {(w.gym_class_id, w.date): {"id": w.id, "position": position(w)} for w in waiting.filter(member=self.membership)}
        days = []
        for i in range(7):
            day = start + timedelta(days=i)
            items = []
            for c in classes:
                if c.weekday != i:
                    continue
                item = GymClassSerializer(c).data
                item["date"] = day.isoformat()
                item["booked"] = counts.get((c.id, day), 0)
                item["my_booking"] = mine.get((c.id, day))
                item["waiting"] = wait_counts.get((c.id, day), 0)
                item["my_waitlist"] = my_wait.get((c.id, day))
                items.append(item)
            days.append({"date": day.isoformat(), "weekday": i, "classes": items})
        return Response({"start": start.isoformat(), "days": days})


class BookingViewSet(GymModelViewSet):
    model = ClassBooking
    serializer_class = BookingSerializer
    filterset_fields = ["gym_class", "date", "status", "member"]
    http_method_names = ["get", "post", "delete", "head", "options"]

    def get_base_queryset(self):
        qs = ClassBooking.objects.select_related("gym_class__trainer__user", "member__user")
        if not self.is_staff_role:
            qs = qs.filter(member=self.membership)
        if self.request.query_params.get("upcoming"):
            qs = qs.filter(date__gte=timezone.localdate()).exclude(status="cancelled")
        return qs

    def perform_create(self, serializer):
        member = serializer.validated_data.get("member") if self.is_staff_role else None
        member = member or self.membership
        klass, day = serializer.validated_data["gym_class"], serializer.validated_data["date"]
        existing = ClassBooking.objects.filter(gym_class=klass, member=member, date=day).first()
        if existing:
            existing.status = ClassBooking.Status.BOOKED
            existing.save(update_fields=["status", "updated_at"])
            serializer.instance = existing
            return
        serializer.save(gym=self.gym, member=member)

    def destroy(self, request, *args, **kwargs):
        booking = self.get_object()
        was_active = booking.status == ClassBooking.Status.BOOKED
        booking.status = ClassBooking.Status.CANCELLED
        booking.save(update_fields=["status", "updated_at"])
        if was_active:
            promote(booking.gym_class, booking.date)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["post"], permission_classes=[HasPerm("classes.manage")])
    def attend(self, request, pk=None):
        booking = self.get_object()
        booking.status = ClassBooking.Status.ATTENDED
        booking.save(update_fields=["status", "updated_at"])
        if not booking.member.checkins.filter(checked_in_at__date=booking.date).exists():
            CheckIn.objects.create(gym=self.gym, member=booking.member, source=CheckIn.Source.CLASS, recorded_by=request.user)
        from apps.gamification.catalog import sync

        sync(booking.member)
        return Response(self.get_serializer(booking).data)


class WaitlistViewSet(GymModelViewSet):
    """Lista de espera. El socio se anota cuando la clase está llena y sale cuando quiera."""

    model = WaitlistEntry
    serializer_class = WaitlistSerializer
    filterset_fields = ["gym_class", "date", "status"]
    http_method_names = ["get", "post", "delete", "head", "options"]
    pagination_class = None

    def get_base_queryset(self):
        qs = WaitlistEntry.objects.select_related("gym_class", "member__user").filter(status="waiting")
        if not self.is_staff_role:
            qs = qs.filter(member=self.membership)
        return qs

    def perform_create(self, serializer):
        member = serializer.validated_data.get("member") if self.is_staff_role else None
        member = member or self.membership
        klass, day = serializer.validated_data["gym_class"], serializer.validated_data["date"]
        if ClassBooking.objects.filter(gym_class=klass, member=member, date=day, status="booked").exists():
            raise ValidationError({"detail": ["Ya tienes cupo en esta clase."]})
        existing = WaitlistEntry.objects.filter(gym_class=klass, member=member, date=day, status="waiting").first()
        if existing:
            serializer.instance = existing
            return
        serializer.save(gym=self.gym, member=member)
        promote(klass, day)  # por si justo se liberó un cupo

    def create(self, request, *args, **kwargs):
        response = super().create(request, *args, **kwargs)
        entry = WaitlistEntry.objects.get(pk=response.data["id"])
        response.data["status"] = entry.status
        response.data["position"] = position(entry) if entry.status == "waiting" else None
        return response

    def destroy(self, request, *args, **kwargs):
        entry = self.get_object()
        entry.status = WaitlistEntry.Status.LEFT
        entry.save(update_fields=["status"])
        return Response(status=status.HTTP_204_NO_CONTENT)
