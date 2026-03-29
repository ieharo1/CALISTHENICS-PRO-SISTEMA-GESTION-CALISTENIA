"""Vistas de la app de entrenamientos."""

from rest_framework import viewsets, permissions, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
from django.db.models import Sum, Avg, Count
from django.db.models.functions import TruncDate, TruncWeek, TruncMonth
from datetime import datetime, timedelta

from .models import WorkoutLog, WorkoutExercise
from .serializers import (
    WorkoutLogSerializer,
    WorkoutLogCreateSerializer,
    WorkoutLogSummarySerializer,
    WorkoutExerciseSerializer,
)
from apps.users.permissions import IsOwnerOrReadOnly


class WorkoutLogViewSet(viewsets.ModelViewSet):
    """
    ViewSet para CRUD de registros de entrenamiento.
    """

    permission_classes = [permissions.IsAuthenticated, IsOwnerOrReadOnly]
    filter_backends = [
        DjangoFilterBackend,
        filters.SearchFilter,
        filters.OrderingFilter,
    ]
    filterset_fields = ["date", "routine", "feeling"]
    search_fields = ["notes"]
    ordering_fields = ["date", "duration_minutes", "created_at"]

    def get_queryset(self):
        """Retornar entrenamientos del usuario actual."""
        return (
            WorkoutLog.objects.filter(user=self.request.user)
            .select_related("routine")
            .prefetch_related("workout_exercises__exercise")
            .annotate(total_exercises=Count("workout_exercises"))
        )

    def get_serializer_class(self):
        """Usar serializer diferente según la acción."""
        if self.action in ["create", "update", "partial_update"]:
            return WorkoutLogCreateSerializer
        elif self.action == "list":
            return WorkoutLogSummarySerializer
        return WorkoutLogSerializer

    @action(detail=False, methods=["get"])
    def stats(self, request):
        """Obtener estadísticas de entrenamiento."""
        user = request.user
        queryset = self.get_queryset()

        # Período de tiempo (por defecto último mes)
        days = int(request.query_params.get("days", 30))
        start_date = datetime.now().date() - timedelta(days=days)

        workouts = queryset.filter(date__gte=start_date)

        stats = {
            "total_workouts": workouts.count(),
            "total_duration": workouts.aggregate(total=Sum("duration_minutes"))["total"]
            or 0,
            "avg_duration": workouts.aggregate(avg=Avg("duration_minutes"))["avg"] or 0,
            "total_calories": workouts.aggregate(total=Sum("calories_burned"))["total"]
            or 0,
        }

        # Distribución por sentimiento
        feeling_dist = (
            workouts.values("feeling").annotate(count=Count("id")).order_by("feeling")
        )
        stats["feeling_distribution"] = list(feeling_dist)

        # Entrenamientos por semana
        weekly = (
            workouts.annotate(week=TruncWeek("date"))
            .values("week")
            .annotate(count=Count("id"), total_duration=Sum("duration_minutes"))
            .order_by("-week")[:8]
        )
        stats["weekly_summary"] = list(weekly)

        return Response(stats)

    @action(detail=False, methods=["get"])
    def calendar(self, request):
        """Obtener datos del calendario de entrenamientos."""
        user = request.user
        year = int(request.query_params.get("year", datetime.now().year))
        month = int(request.query_params.get("month", datetime.now().month))

        workouts = WorkoutLog.objects.filter(
            user=user, date__year=year, date__month=month
        ).values("date", "duration_minutes", "feeling")

        return Response(list(workouts))

    @action(detail=True, methods=["get", "post"])
    def exercises(self, request, pk=None):
        """Listar o agregar ejercicios al entrenamiento."""
        workout = self.get_object()

        if request.method == "GET":
            exercises = workout.workout_exercises.all()
            serializer = WorkoutExerciseSerializer(exercises, many=True)
            return Response(serializer.data)

        elif request.method == "POST":
            serializer = WorkoutExerciseSerializer(data=request.data)
            if serializer.is_valid():
                serializer.save(workout=workout)
                return Response(serializer.data, status=status.HTTP_201_CREATED)
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
