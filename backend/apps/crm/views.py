from datetime import timedelta

from django.db.models import Count, Prefetch, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView

from apps.core.access import HasPerm, has_perm
from apps.core.audit import audit, diff
from apps.core.viewsets import GymModelViewSet
from apps.gyms.models import Gym, GymMember

from .models import Lead, LeadActivity
from .serializers import LeadActivitySerializer, LeadSerializer, PublicLeadSerializer


def _log(lead, kind, text, user=None):
    return LeadActivity.objects.create(lead=lead, kind=kind, text=text[:2000], created_by=user)


class LeadViewSet(GymModelViewSet):
    model = Lead
    serializer_class = LeadSerializer
    permission_classes = [HasPerm("leads.manage")]
    filterset_fields = ["status", "source", "assigned_to"]
    search_fields = ["first_name", "last_name", "phone", "email"]
    ordering_fields = ["created_at", "next_follow_up", "trial_date"]

    def get_base_queryset(self):
        qs = Lead.objects.select_related("branch", "interest", "assigned_to__user", "trial_class", "referred_by__user").prefetch_related(
            Prefetch("activities", queryset=LeadActivity.objects.select_related("created_by")))
        if self.request.query_params.get("open") == "1":
            qs = qs.exclude(status__in=["won", "lost"])
        if self.request.query_params.get("due") == "1":
            qs = qs.filter(next_follow_up__lte=timezone.localdate()).exclude(status__in=["won", "lost"])
        return self.filter_by_branch(qs, include_unassigned=True)

    def perform_create(self, serializer):
        lead = serializer.save(gym=self.gym, branch=serializer.validated_data.get("branch") or self.branch,
                               assigned_to=serializer.validated_data.get("assigned_to") or self.membership)
        _log(lead, "status", f"Registrado como prospecto ({lead.get_source_display()})", self.request.user)
        audit(self.request, "lead.create", f"Registró al prospecto {lead.full_name}", lead)

    def perform_update(self, serializer):
        before = serializer.instance.status
        changes = diff(serializer.instance, serializer.validated_data)
        lead = serializer.save()
        if lead.status != before:
            _log(lead, "status", f"{Lead.Status(before).label} → {lead.get_status_display()}" + (f": {lead.lost_reason}" if lead.status == "lost" else ""), self.request.user)
        audit(self.request, "lead.update", f"Editó al prospecto {lead.full_name}", lead, changes)

    @action(detail=True, methods=["post"])
    def activity(self, request, pk=None):
        lead = self.get_object()
        s = LeadActivitySerializer(data=request.data)
        s.is_valid(raise_exception=True)
        if not s.validated_data.get("text", "").strip():
            raise ValidationError({"text": ["Escribe qué pasó."]})
        a = s.save(lead=lead, created_by=request.user)
        if lead.status == "new" and a.kind in ("call", "whatsapp", "email", "visit"):
            lead.status = "contacted"
            lead.save(update_fields=["status", "updated_at"])
        if request.data.get("next_follow_up"):
            lead.next_follow_up = request.data["next_follow_up"]
            lead.save(update_fields=["next_follow_up", "updated_at"])
        return Response(self.get_serializer(self.get_queryset().get(pk=lead.pk)).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["get"])
    def activities(self, request, pk=None):
        return Response(LeadActivitySerializer(self.get_object().activities.select_related("created_by"), many=True).data)

    @action(detail=True, methods=["post"])
    def convert(self, request, pk=None):
        """Lo inscribe como socio: crea su ficha y queda listo para venderle la membresía."""
        from apps.gyms.serializers import MemberDetailSerializer

        lead = self.get_object()
        if lead.member_id:
            raise ValidationError({"detail": "Este prospecto ya es socio."})
        data = {"first_name": lead.first_name, "last_name": lead.last_name, "phone": lead.phone, "email": lead.email,
                "role": "member", "goals": lead.goal, "home_branch_id": (lead.branch_id or (self.branch.id if self.branch else None))}
        s = MemberDetailSerializer(data={k: v for k, v in data.items() if v not in (None, "")}, context=self.get_serializer_context())
        s.is_valid(raise_exception=True)
        member = s.save(gym=self.gym)
        if lead.assigned_to_id and lead.assigned_to.role == "trainer":
            member.trainer = lead.assigned_to
            member.save(update_fields=["trainer"])
        lead.member, lead.status, lead.won_at = member, "won", timezone.now()
        lead.save(update_fields=["member", "status", "won_at", "updated_at"])
        _log(lead, "status", "Se inscribió como socio", request.user)
        audit(request, "lead.convert", f"Inscribió como socio al prospecto {lead.full_name}", lead)
        return Response({"member_id": member.id, "lead": self.get_serializer(self.get_queryset().get(pk=lead.pk)).data})

    @action(detail=False, methods=["get"])
    def summary(self, request):
        today = timezone.localdate()
        base = self.filter_by_branch(Lead.objects.filter(gym=self.gym), include_unassigned=True)
        since = today - timedelta(days=30)
        recent = base.filter(created_at__date__gte=since)
        won_recent = base.filter(won_at__date__gte=since).count()
        counts = {r["status"]: r["n"] for r in base.values("status").annotate(n=Count("id"))}
        by_source = [{"source": Lead.Source(r["source"]).label, "total": r["n"], "won": r["won"]}
                     for r in recent.values("source").annotate(n=Count("id"), won=Count("id", filter=Q(status="won"))).order_by("-n")]
        closed = recent.filter(status__in=["won", "lost"]).count()
        return Response({
            "pipeline": [{"status": s.value, "label": s.label, "count": counts.get(s.value, 0)} for s in Lead.Status],
            "new_30d": recent.count(), "won_30d": won_recent,
            "conversion": round(100 * recent.filter(status="won").count() / closed) if closed else None,
            "due_today": base.filter(next_follow_up__lte=today).exclude(status__in=["won", "lost"]).count(),
            "trials_upcoming": base.filter(trial_date__gte=today, status="trial").count(),
            "by_source": by_source,
        })


class PublicGymView(APIView):
    """Página pública del gimnasio para pedir una clase de prueba. No necesita cuenta."""

    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_classes = [AnonRateThrottle]

    def get(self, request, slug):
        gym = get_object_or_404(Gym, slug=slug, is_active=True)
        branches = [{"id": b.id, "name": b.name, "address": b.address, "opening_hours": b.opening_hours}
                    for b in gym.branches.filter(is_active=True)]
        classes = [{"name": c["name"], "weekday": c["weekday"], "start_time": c["start_time"].strftime("%H:%M"), "branch": c["branch__name"]}
                   for c in gym.classes.filter(is_active=True).values("name", "weekday", "start_time", "branch__name").order_by("weekday", "start_time")]
        plans = [{"name": p.name, "price": str(p.price), "duration_days": p.duration_days, "is_vip": p.is_vip}
                 for p in gym.plans.filter(is_active=True).order_by("order", "price")]
        return Response({"name": gym.name, "slug": gym.slug, "brand_color": gym.brand_color, "city": gym.city, "phone": gym.phone,
                         "whatsapp": gym.whatsapp, "address": gym.address, "opening_hours": gym.opening_hours,
                         "branches": branches, "classes": classes, "plans": plans})

    def post(self, request, slug):
        gym = get_object_or_404(Gym, slug=slug, is_active=True)
        s = PublicLeadSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        if d.get("website"):
            return Response({"ok": True}, status=status.HTTP_201_CREATED)  # bot: se ignora en silencio
        branch = gym.branches.filter(pk=d.get("branch_id"), is_active=True).first() if d.get("branch_id") else None
        since = timezone.now() - timedelta(days=1)
        if Lead.objects.filter(gym=gym, phone=d["phone"], created_at__gte=since).exists():
            return Response({"ok": True, "message": "Ya recibimos tus datos. Te escribimos pronto."}, status=status.HTTP_201_CREATED)
        lead = Lead.objects.create(gym=gym, branch=branch, first_name=d["first_name"], last_name=d.get("last_name", ""), phone=d["phone"],
                                   email=d.get("email", ""), goal=d.get("goal", ""), source=Lead.Source.WEB,
                                   next_follow_up=timezone.localdate())
        _log(lead, "status", "Pidió una clase de prueba desde la página web")
        from apps.notifications.services import notify

        staff = [m for m in GymMember.objects.filter(gym=gym, is_active=True, role__in=GymMember.STAFF_ROLES).select_related("user", "gym")
                 if has_perm(m, "leads.manage")]
        notify(staff, kind="staff", title=f"Nuevo prospecto: {lead.full_name}", body=f"Pidió una clase de prueba. Teléfono {lead.phone}.",
               link="/prospectos", email=False)
        return Response({"ok": True, "message": "¡Listo! Te escribimos para agendar tu clase de prueba."}, status=status.HTTP_201_CREATED)
