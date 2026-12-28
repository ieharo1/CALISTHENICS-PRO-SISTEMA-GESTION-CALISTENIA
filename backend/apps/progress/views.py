from django.utils import timezone
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from apps.core.permissions import IsGymMember
from apps.core.viewsets import GymModelViewSet

from .models import BodyMeasurement
from .serializers import BodyMeasurementSerializer
from .services import weight_summary


class MeasurementViewSet(GymModelViewSet):
    """Peso y medidas. El socio registra las suyas; el equipo registra evaluaciones de cualquier socio."""

    model = BodyMeasurement
    serializer_class = BodyMeasurementSerializer
    permission_classes = [IsGymMember]
    filterset_fields = ["member"]
    ordering_fields = ["date"]

    def get_base_queryset(self):
        qs = BodyMeasurement.objects.select_related("member")
        if not self.is_staff_role:
            qs = qs.filter(member=self.membership)
        return qs

    def _target_member(self):
        member_id = self.request.query_params.get("member") or self.request.data.get("member_id")
        if member_id and self.is_staff_role:
            member = self.gym.members.filter(pk=member_id).first()
            if member:
                return member
        return self.membership

    def perform_create(self, serializer):
        serializer.save(
            gym=self.gym, member=self._target_member(), recorded_by=self.request.user,
            date=serializer.validated_data.get("date") or timezone.localdate(),
        )

    def perform_update(self, serializer):
        if not self.is_staff_role and serializer.instance.member_id != self.membership.id:
            raise PermissionDenied()
        serializer.save()

    @action(detail=False, methods=["get"])
    def summary(self, request):
        days = int(request.query_params.get("days", 180))
        return Response(weight_summary(self._target_member(), days=days))
