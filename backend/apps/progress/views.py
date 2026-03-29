"""Vistas de la app de progreso."""

from rest_framework import viewsets, permissions, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
from django.db.models import Max, Min, Count, F, Q
from django.db.models.functions import TruncDate

from .models import Progress
from .serializers import (
    ProgressSerializer,
    ProgressCreateSerializer,
    ProgressSummarySerializer,
)
from apps.users.permissions import IsOwnerOrReadOnly


class ProgressViewSet(viewsets.ModelViewSet):
    """
    ViewSet para CRUD de registros de progreso.
    """

    permission_classes = [permissions.IsAuthenticated, IsOwnerOrReadOnly]
    filter_backends = [
        DjangoFilterBackend,
        filters.SearchFilter,
        filters.OrderingFilter,
    ]
    filterset_fields = ["exercise", "date"]
    search_fields = ["notes"]
    ordering_fields = ["date", "reps", "sets", "weight"]

    def get_queryset(self):
        """Retornar registros de progreso del usuario actual."""
        return Progress.objects.filter(user=self.request.user).select_related(
            "exercise"
        )

    def get_serializer_class(self):
        """Usar serializer diferente según la acción."""
        if self.action in ["create", "update", "partial_update"]:
            return ProgressCreateSerializer
        elif self.action == "list":
            return ProgressSummarySerializer
        return ProgressSerializer

    def perform_create(self, serializer):
        """Asignar usuario actual al crear registro."""
        serializer.save(user=self.request.user)

    @action(detail=False, methods=["get"])
    def stats(self, request):
        """Obtener estadísticas de progreso por ejercicio."""
        user = request.user
        exercise_id = request.query_params.get("exercise_id")

        queryset = self.get_queryset()

        if exercise_id:
            queryset = queryset.filter(exercise_id=exercise_id)

        # Agrupar por ejercicio y obtener estadísticas
        exercises = queryset.values("exercise", "exercise__name").annotate(
            total_sessions=Count("id"),
            max_reps=Max("reps"),
            min_reps=Min("reps"),
            max_sets=Max("sets"),
            max_weight=Max("weight"),
            first_date=Min("date"),
            last_date=Max("date"),
        )

        stats = []
        for ex in exercises:
            # Calcular mejora
            first = queryset.filter(
                exercise_id=ex["exercise"], date=ex["first_date"]
            ).first()
            last = (
                queryset.filter(exercise_id=ex["exercise"], date=ex["last_date"])
                .order_by("-date")
                .first()
            )

            reps_improvement = 0
            sets_improvement = 0
            if first and last and first.reps > 0:
                reps_improvement = ((last.reps - first.reps) / first.reps) * 100
            if first and last and first.sets > 0:
                sets_improvement = ((last.sets - first.sets) / first.sets) * 100

            stats.append(
                {
                    "exercise_id": ex["exercise"],
                    "exercise_name": ex["exercise__name"],
                    "total_sessions": ex["total_sessions"],
                    "max_reps": ex["max_reps"],
                    "max_sets": ex["max_sets"],
                    "max_weight": ex["max_weight"],
                    "reps_improvement": round(reps_improvement, 2),
                    "sets_improvement": round(sets_improvement, 2),
                    "first_date": ex["first_date"],
                    "last_date": ex["last_date"],
                }
            )

        return Response(stats)

    @action(detail=False, methods=["get"])
    def chart_data(self, request):
        """Obtener datos para gráficas de progreso."""
        user = request.user
        exercise_id = request.query_params.get("exercise_id")

        if not exercise_id:
            return Response(
                {"error": "Se requiere exercise_id"}, status=status.HTTP_400_BAD_REQUEST
            )

        # Obtener historial de progreso para el ejercicio
        progress_history = (
            Progress.objects.filter(user=user, exercise_id=exercise_id)
            .order_by("date")
            .values("date", "reps", "sets", "weight")
        )

        return Response(list(progress_history))

    @action(detail=False, methods=["get"])
    def calendar(self, request):
        """Obtener datos del calendario de progreso."""
        user = request.user
        year = int(request.query_params.get("year", 2024))
        month = int(request.query_params.get("month", 1))

        progress_records = (
            Progress.objects.filter(user=user, date__year=year, date__month=month)
            .values("date")
            .annotate(count=Count("id"))
        )

        return Response(list(progress_records))
