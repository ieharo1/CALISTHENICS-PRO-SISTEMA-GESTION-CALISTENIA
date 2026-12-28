from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.core.access import HasPerm, has_perm
from apps.core.audit import audit
from apps.core.permissions import IsGymMember
from apps.core.viewsets import GymModelViewSet
from apps.gyms.models import GymMember
from apps.memberships.serializers import SubscriptionSerializer

from .models import CheckIn
from .serializers import CheckInCreateSerializer, CheckInSerializer
from .services import CheckInRejected, already_checked_in_today, validate_access


class CheckInViewSet(GymModelViewSet):
    """Asistencias. Recepción registra por código o socio; el socio puede marcar su propia entrada."""

    model = CheckIn
    serializer_class = CheckInSerializer
    filterset_fields = ["member", "source", "branch", "forced"]
    ordering_fields = ["checked_in_at"]
    http_method_names = ["get", "post", "delete", "head", "options"]

    def get_permissions(self):
        if self.action == "destroy":
            return [HasPerm("checkin.force")()]
        return [IsGymMember()]

    def get_base_queryset(self):
        qs = CheckIn.objects.select_related("member__user")
        if not self.is_staff_role:
            qs = qs.filter(member=self.membership)
        date = self.request.query_params.get("date")
        if date:
            qs = qs.filter(checked_in_at__date=date)
        if self.is_staff_role and not self.request.query_params.get("member"):
            qs = self.filter_by_branch(qs, include_unassigned=self.branch is None)
        return qs.select_related("branch")

    def create(self, request, *args, **kwargs):
        payload = CheckInCreateSerializer(data=request.data)
        payload.is_valid(raise_exception=True)
        data = payload.validated_data
        from apps.gyms.models import Branch

        branch = self.branch or Branch.objects.filter(gym=self.gym, is_active=True, is_main=True).first()
        if data.get("qr") and has_perm(self.membership, "checkin.desk"):
            from apps.gyms.insights import read_pass_token

            try:
                member = read_pass_token(data["qr"], self.gym)
            except ValueError as exc:
                return Response({"error": True, "message": str(exc), "reason": "bad_qr"}, status=400)
            source = CheckIn.Source.QR
        elif has_perm(self.membership, "checkin.desk") and (data.get("member_id") or data.get("code")):
            members = GymMember.objects.filter(gym=self.gym).select_related("user", "gym")
            member = (
                members.filter(pk=data["member_id"]).first()
                if data.get("member_id")
                else members.filter(code=data["code"].strip()).first()
                or (members.filter(id_number=data["code"].strip(), role="member").first() if len(data["code"].strip()) >= 6 else None)
            )
            if member is None:
                return Response({"error": True, "message": "No encontramos a esa persona.", "reason": "not_found"}, status=404)
            source = CheckIn.Source.DESK
        else:
            member = self.membership
            source = CheckIn.Source.APP
            branch = self.branch or member.home_branch or branch
        force = bool(data.get("force") and has_perm(self.membership, "checkin.force"))
        forced = False
        try:
            sub = validate_access(member, branch)
        except CheckInRejected as exc:
            if not force:
                return Response(
                    {"error": True, "message": exc.message, "reason": exc.reason, "member": {"id": member.id, "name": member.user.get_full_name()}},
                    status=status.HTTP_409_CONFLICT,
                )
            sub = None
            forced = True
            reason = exc.message
        repeated = already_checked_in_today(member)
        checkin = CheckIn.objects.create(
            gym=self.gym, member=member, source=source, note=data.get("note", ""), recorded_by=request.user,
            branch=branch, forced=forced,
        )
        if forced:
            audit(request, "checkin.force", f"Dejó pasar a {member.user.get_full_name()} sin membresía vigente ({reason})", checkin)
        body = CheckInSerializer(checkin).data
        body["repeated_today"] = repeated
        body["subscription"] = SubscriptionSerializer(sub).data if sub else None
        body["member"]["is_vip"] = bool(sub and sub.plan.is_vip)
        from apps.gamification.catalog import sync

        body["achievements"] = [a[3] for a in sync(member)]
        return Response(body, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=["get"])
    def today(self, request):
        qs = self.get_queryset().filter(checked_in_at__date=timezone.localdate())
        return Response({"count": qs.count(), "results": CheckInSerializer(qs[:100], many=True).data})

    def perform_destroy(self, instance):
        audit(self.request, "checkin.delete", f"Borró una entrada de {instance.member.user.get_full_name()}", instance)
        instance.delete()
