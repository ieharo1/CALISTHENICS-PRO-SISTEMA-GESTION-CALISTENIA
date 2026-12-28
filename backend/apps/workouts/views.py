from django.db.models import Count, F, FloatField, Q, Sum
from django.db.models.functions import Coalesce
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from apps.core.permissions import IsGymMember
from apps.core.viewsets import GymModelViewSet
from apps.routines.models import RoutineDay

from .models import WorkoutSession
from .serializers import WorkoutSessionListSerializer, WorkoutSessionSerializer
from .services import last_performance, member_stats, start_session


class WorkoutSessionViewSet(GymModelViewSet):
    """Entrenamientos. El socio maneja los suyos; el equipo los consulta con ``?member=``."""

    model = WorkoutSession
    permission_classes = [IsGymMember]
    filterset_fields = ["member", "routine", "date"]
    ordering_fields = ["date", "duration_minutes"]

    def get_serializer_class(self):
        return WorkoutSessionListSerializer if self.action == "list" else WorkoutSessionSerializer

    def get_base_queryset(self):
        qs = (
            WorkoutSession.objects.select_related("member__user")
            .prefetch_related("sets__exercise")
            .annotate(
                sets_done=Count("sets", filter=Q(sets__done=True), distinct=True),
                exercises_count=Count("sets__exercise", distinct=True),
                volume=Coalesce(Sum(F("sets__weight") * F("sets__reps"), filter=Q(sets__done=True), output_field=FloatField()), 0.0),
            )
            .order_by("-date", "-id")
        )
        if not self.is_staff_role or self.request.query_params.get("mine") in ("1", "true"):
            qs = qs.filter(member=self.membership)
        if self.request.query_params.get("finished") in ("1", "true"):
            qs = qs.filter(finished_at__isnull=False)
        return qs

    def _target_member(self):
        member_id = self.request.query_params.get("member") or self.request.data.get("member_id")
        if member_id and self.is_staff_role:
            member = self.gym.members.filter(pk=member_id).first()
            if member:
                return member
        return self.membership

    def perform_create(self, serializer):
        serializer.save(gym=self.gym, member=self._target_member(), date=serializer.validated_data.get("date") or timezone.localdate())

    def _check_own(self, session):
        if session.member_id != self.membership.id and not self.is_staff_role:
            raise PermissionDenied("Este entrenamiento no es tuyo.")

    def perform_update(self, serializer):
        self._check_own(serializer.instance)
        serializer.save()

    def perform_destroy(self, instance):
        self._check_own(instance)
        instance.delete()

    @action(detail=False, methods=["post"])
    def start(self, request):
        """Empieza un entrenamiento guiado desde un día de rutina (``routine_day``) o libre."""
        day = None
        if request.data.get("routine_day"):
            day = RoutineDay.objects.filter(pk=request.data["routine_day"], routine__gym=self.gym).first()
            if day is None:
                return Response({"error": True, "message": "Ese día de rutina no existe."}, status=404)
        open_session = WorkoutSession.objects.filter(member=self.membership, finished_at__isnull=True).first()
        if open_session and not request.data.get("force_new"):
            return Response(self._detail(open_session), status=200)
        session = start_session(self.membership, day, title=request.data.get("title"))
        return Response(self._detail(session), status=status.HTTP_201_CREATED)

    def _detail(self, session):
        session = self.get_base_queryset().get(pk=session.pk)
        data = WorkoutSessionSerializer(session, context=self.get_serializer_context()).data
        seen = {}
        for s in session.sets.all():
            if s.exercise_id not in seen:
                seen[s.exercise_id] = last_performance(session.member, s.exercise, exclude_session=session)
        data["last_time"] = {str(k): v for k, v in seen.items()}
        return data

    def retrieve(self, request, *args, **kwargs):
        return Response(self._detail(self.get_object()))

    @action(detail=True, methods=["post"])
    def finish(self, request, pk=None):
        session = self.get_object()
        self._check_own(session)
        if request.data.get("sets") is not None or request.data.get("feeling") is not None or request.data.get("notes") is not None:
            serializer = WorkoutSessionSerializer(session, data=request.data, partial=True, context=self.get_serializer_context())
            serializer.is_valid(raise_exception=True)
            serializer.save()
        session.refresh_from_db()
        session.finished_at = timezone.now()
        if session.started_at and not request.data.get("duration_minutes"):
            session.duration_minutes = max(1, round((session.finished_at - session.started_at).total_seconds() / 60))
        elif request.data.get("duration_minutes"):
            session.duration_minutes = int(request.data["duration_minutes"])
        session.save()
        from apps.gamification.catalog import sync

        data = self._detail(session)
        data["achievements"] = [{"title": a[3], "description": a[4], "icon": a[5], "tier": a[6]} for a in sync(session.member)]
        return Response(data)

    @action(detail=False, methods=["get"])
    def stats(self, request):
        member = self._target_member()
        return Response(member_stats(member))
