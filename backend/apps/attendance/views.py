from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.core.permissions import IsGymManager, IsGymMember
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
    filterset_fields = ["member", "source"]
    ordering_fields = ["checked_in_at"]
    http_method_names = ["get", "post", "delete", "head", "options"]

    def get_permissions(self):
        if self.action == "destroy":
            return [IsGymManager()]
        return [IsGymMember()]

    def get_base_queryset(self):
        qs = CheckIn.objects.select_related("member__user")
        if not self.is_staff_role:
            qs = qs.filter(member=self.membership)
        date = self.request.query_params.get("date")
        if date:
            qs = qs.filter(checked_in_at__date=date)
        return qs

    def create(self, request, *args, **kwargs):
        payload = CheckInCreateSerializer(data=request.data)
        payload.is_valid(raise_exception=True)
        data = payload.validated_data
        if self.is_staff_role and (data.get("member_id") or data.get("code")):
            members = GymMember.objects.filter(gym=self.gym).select_related("user", "gym")
            member = (
                members.filter(pk=data["member_id"]).first()
                if data.get("member_id")
                else members.filter(code=data["code"].strip()).first()
            )
            if member is None:
                return Response({"error": True, "message": "No encontramos a esa persona.", "reason": "not_found"}, status=404)
            source = CheckIn.Source.DESK
        else:
            member = self.membership
            source = CheckIn.Source.APP
        force = data.get("force") and self.is_manager_role
        try:
            sub = validate_access(member)
        except CheckInRejected as exc:
            if not force:
                return Response(
                    {"error": True, "message": exc.message, "reason": exc.reason, "member": {"id": member.id, "name": member.user.get_full_name()}},
                    status=status.HTTP_409_CONFLICT,
                )
            sub = None
        repeated = already_checked_in_today(member)
        checkin = CheckIn.objects.create(
            gym=self.gym, member=member, source=source, note=data.get("note", ""), recorded_by=request.user
        )
        body = CheckInSerializer(checkin).data
        body["repeated_today"] = repeated
        body["subscription"] = SubscriptionSerializer(sub).data if sub else None
        return Response(body, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=["get"])
    def today(self, request):
        qs = self.get_queryset().filter(checked_in_at__date=timezone.localdate())
        return Response({"count": qs.count(), "results": CheckInSerializer(qs[:100], many=True).data})
