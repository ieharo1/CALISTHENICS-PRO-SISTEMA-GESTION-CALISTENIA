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

from apps.core.permissions import IsGymManager, IsGymMember, IsGymStaff
from apps.core.tenancy import GymScopedMixin
from apps.memberships.selectors import (
    MEMBER_STATUSES,
    annotate_membership_status,
    current_subscription,
    filter_by_membership_status,
    latest_subscription,
)

from .models import Gym, GymMember, Invitation
from .serializers import (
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
        return [IsGymManager()]

    def get_object(self):
        return self.gym


class RegenerateJoinCodeView(GymScopedMixin, APIView):
    permission_classes = [IsGymManager]

    def post(self, request):
        return Response({"join_code": self.gym.regenerate_join_code()})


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
            return [IsGymStaff()]
        return [IsGymManager()]

    def get_serializer_class(self):
        return MemberListSerializer if self.action == "list" else MemberDetailSerializer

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
        return qs

    def perform_create(self, serializer):
        serializer.save(gym=self.gym)

    def perform_destroy(self, instance):
        if instance.user_id == self.request.user.id:
            raise PermissionDenied("No puedes darte de baja a ti mismo.")
        if instance.role == GymMember.Role.OWNER and self.membership.role != GymMember.Role.OWNER:
            raise PermissionDenied("Solo el dueño puede dar de baja a otro dueño.")
        instance.is_active = False
        instance.save(update_fields=["is_active", "updated_at"])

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
        return Response({"message": "Persona reactivada."})

    @action(detail=False, methods=["get"])
    def export(self, request):
        qs = self.filter_queryset(self.get_queryset())
        response = HttpResponse(content_type="text/csv; charset=utf-8")
        response["Content-Disposition"] = f'attachment; filename="socios-{self.gym.slug}.csv"'
        response.write("\ufeff")
        writer = csv.writer(response)
        writer.writerow(["Código", "Nombre", "Apellido", "Correo", "Teléfono", "Rol", "Estado", "Vence", "Ingreso"])
        for m in qs:
            email = "" if m.user.email.endswith("@sin-correo.local") else m.user.email
            writer.writerow([
                m.code, m.user.first_name, m.user.last_name, email, m.user.phone, m.get_role_display(),
                MEMBER_STATUSES.get(m.membership_status, ""), m.membership_end or "", m.joined_on,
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
            "weight_goal_kg", "weekly_goal", "first_name", "last_name", "phone",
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
    """Panel del gimnasio. Los entrenadores lo ven sin los datos de dinero."""

    permission_classes = [IsGymStaff]

    def get(self, request):
        from apps.attendance.models import CheckIn
        from apps.classes.models import ClassBooking, GymClass
        from apps.memberships.models import Payment, Plan, Subscription
        from apps.workouts.models import WorkoutSession

        gym = self.gym
        today = timezone.localdate()
        now = timezone.now()
        month_start = today.replace(day=1)
        members = GymMember.objects.filter(gym=gym, role=GymMember.Role.MEMBER, is_active=True)
        annotated = annotate_membership_status(members, notice_days=gym.expiring_notice_days)
        status_counts = {k: 0 for k in MEMBER_STATUSES}
        for row in annotated.values("membership_status").annotate(n=Count("id")):
            status_counts[row["membership_status"]] = row["n"]

        expiring = (
            annotated.filter(membership_status="expiring").select_related("user").order_by("membership_end")[:6]
        )
        checkins = CheckIn.objects.filter(gym=gym)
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
        for c in GymClass.objects.filter(gym=gym, weekday=weekday, is_active=True).select_related("trainer__user"):
            booked = ClassBooking.objects.filter(gym_class=c, date=today).exclude(status="cancelled").count()
            classes_today.append({
                "id": c.id, "name": c.name, "start_time": c.start_time.strftime("%H:%M"), "capacity": c.capacity,
                "booked": booked, "trainer": c.trainer.user.get_full_name() if c.trainer else None, "color": c.color,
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
        if self.membership.is_manager:
            payments = Payment.objects.filter(gym=gym)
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
            active_subs = Subscription.objects.filter(gym=gym, status="active", start_date__lte=today, end_date__gte=today)
            plan_mix = list(
                active_subs.values("plan__name", "plan__color").annotate(n=Count("id")).order_by("-n")
            )
            pending = Decimal("0")
            for s in Subscription.objects.filter(gym=gym, end_date__gte=today - timedelta(days=60)).exclude(status="cancelled").annotate(_paid=Sum("payments__amount")):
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
