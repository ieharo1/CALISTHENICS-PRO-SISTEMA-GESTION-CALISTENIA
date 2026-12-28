from django.db.models import Count, Q
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from apps.core.access import HasPerm
from apps.core.permissions import IsGymMember
from apps.core.viewsets import GymModelViewSet

from .models import Exercise, Routine, RoutineAssignment
from .serializers import AssignmentSerializer, ExerciseSerializer, RoutineListSerializer, RoutineSerializer


class ExerciseViewSet(GymModelViewSet):
    """Biblioteca general + ejercicios propios del gimnasio."""

    model = Exercise
    serializer_class = ExerciseSerializer
    permission_classes = [HasPerm("routines.manage", read_for_members=True)]
    filterset_fields = ["muscle_group", "difficulty", "equipment", "pattern"]
    search_fields = ["name", "description", "secondary_muscles"]
    ordering_fields = ["name", "muscle_group", "difficulty"]

    def get_queryset(self):
        if self.gym is None:
            return Exercise.objects.none()
        qs = Exercise.objects.filter(Q(gym__isnull=True) | Q(gym=self.gym))
        if self.request.query_params.get("custom") in ("1", "true"):
            qs = qs.filter(gym=self.gym)
        return qs

    def _check_editable(self, obj):
        if obj.gym_id is None:
            raise PermissionDenied("Los ejercicios de la biblioteca general no se editan. Crea uno propio.")

    def perform_update(self, serializer):
        self._check_editable(serializer.instance)
        serializer.save()

    def perform_destroy(self, instance):
        self._check_editable(instance)
        if instance.routine_items.exists() or instance.logged_sets.exists():
            raise PermissionDenied("Este ejercicio se usa en rutinas o entrenamientos.")
        instance.delete()

    @action(detail=True, methods=["get"])
    def history(self, request, pk=None):
        """Historial del socio en este ejercicio: última vez, mejor marca y evolución."""
        from apps.workouts.services import exercise_history

        exercise = self.get_object()
        member = self.membership
        if self.is_staff_role and request.query_params.get("member"):
            member = self.gym.members.filter(pk=request.query_params["member"]).first() or member
        return Response(exercise_history(member, exercise))


class RoutineViewSet(GymModelViewSet):
    """Rutinas del gimnasio. El socio ve las asignadas a él y las que creó."""

    model = Routine
    permission_classes = [IsGymMember]
    filterset_fields = ["level", "goal", "is_template"]
    search_fields = ["name", "description"]
    ordering_fields = ["name", "updated_at"]

    def get_serializer_class(self):
        return RoutineListSerializer if self.action == "list" else RoutineSerializer

    def get_base_queryset(self):
        qs = (
            Routine.objects.select_related("created_by__user")
            .prefetch_related("days__exercises__exercise")
            .annotate(
                days_count=Count("days", distinct=True),
                exercises_count=Count("days__exercises", distinct=True),
                assigned_count=Count("assignments", filter=Q(assignments__is_active=True), distinct=True),
            )
            .order_by("-updated_at")
        )
        if not self.is_staff_role:
            qs = qs.filter(Q(assignments__member=self.membership) | Q(created_by=self.membership)).distinct()
        return qs

    def perform_create(self, serializer):
        serializer.save(gym=self.gym, created_by=self.membership, is_template=self.is_staff_role and serializer.validated_data.get("is_template", True))

    def _check_owner(self, routine):
        if not self.is_staff_role and routine.created_by_id != self.membership.id:
            raise PermissionDenied("Solo puedes editar las rutinas que creaste tú.")

    def perform_update(self, serializer):
        self._check_owner(serializer.instance)
        serializer.save()

    def perform_destroy(self, instance):
        self._check_owner(instance)
        instance.delete()

    @action(detail=True, methods=["post"])
    def duplicate(self, request, pk=None):
        routine = self.get_object()
        data = RoutineSerializer(routine, context=self.get_serializer_context()).data
        data["name"] = f"{routine.name} (copia)"
        for day in data.get("days", []):
            for item in day.get("exercises", []):
                item["exercise_id"] = item["exercise"]["id"]
        serializer = RoutineSerializer(data=data, context=self.get_serializer_context())
        serializer.is_valid(raise_exception=True)
        serializer.save(gym=self.gym, created_by=self.membership, is_template=self.is_staff_role)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], permission_classes=[HasPerm("routines.manage")])
    def assign(self, request, pk=None):
        """Asigna la rutina a uno o varios socios: ``{"member_ids": [..], "start_date": .., "notes": ..}``."""
        routine = self.get_object()
        ids = request.data.get("member_ids") or []
        members = list(self.gym.members.filter(pk__in=ids, is_active=True))
        if not members:
            return Response({"error": True, "message": "Elige al menos un socio."}, status=400)
        start = request.data.get("start_date") or timezone.localdate()
        created = []
        for m in members:
            RoutineAssignment.objects.filter(member=m, is_active=True).update(is_active=False)
            created.append(
                RoutineAssignment.objects.create(
                    gym=self.gym, routine=routine, member=m, assigned_by=request.user, start_date=start,
                    notes=request.data.get("notes", ""),
                )
            )
        from apps.notifications.services import notify

        notify([m for m in members if m.role == "member"], kind="training", title=f"Tienes una rutina nueva: {routine.name}",
               body=(request.data.get("notes") or f"{request.user.get_full_name()} te asignó esta rutina.")[:400], link="/mis-rutinas")
        return Response(AssignmentSerializer(created, many=True).data, status=status.HTTP_201_CREATED)


class AssignmentViewSet(GymModelViewSet):
    model = RoutineAssignment
    serializer_class = AssignmentSerializer
    filterset_fields = ["member", "routine", "is_active"]
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [IsGymMember()]
        return [HasPerm("routines.manage")()]

    def get_base_queryset(self):
        qs = RoutineAssignment.objects.select_related("routine", "member__user", "assigned_by").prefetch_related("routine__days")
        if not self.is_staff_role:
            qs = qs.filter(member=self.membership)
        return qs

    def perform_create(self, serializer):
        RoutineAssignment.objects.filter(member=serializer.validated_data["member"], is_active=True).update(is_active=False)
        serializer.save(gym=self.gym, assigned_by=self.request.user)
