"""Serializers de la app de progreso."""

from rest_framework import serializers
from .models import Progress
from apps.routines.models import Exercise
from apps.routines.serializers import ExerciseSerializer


class ProgressSerializer(serializers.ModelSerializer):
    """Serializer para el modelo Progress."""

    user = serializers.StringRelatedField(read_only=True)
    exercise = ExerciseSerializer(read_only=True)
    exercise_id = serializers.PrimaryKeyRelatedField(
        queryset=Exercise.objects.all(), source="exercise", write_only=True
    )
    total_volume = serializers.FloatField(read_only=True)

    class Meta:
        model = Progress
        fields = [
            "id",
            "user",
            "exercise",
            "exercise_id",
            "reps",
            "sets",
            "weight",
            "date",
            "notes",
            "total_volume",
            "created_at",
        ]
        read_only_fields = ["id", "user", "created_at"]

    def __init__(self, *args, **kwargs):
        """Inicializar con queryset dinámico de ejercicios."""
        super().__init__(*args, **kwargs)
        from apps.routines.models import Exercise

        self.fields["exercise_id"].queryset = Exercise.objects.all()


class ProgressCreateSerializer(serializers.ModelSerializer):
    """Serializer para crear registros de progreso."""

    class Meta:
        model = Progress
        fields = ["id", "exercise", "reps", "sets", "weight", "date", "notes"]
        read_only_fields = ["id"]


class ProgressSummarySerializer(serializers.ModelSerializer):
    """Serializer resumido para listas de progreso."""

    exercise_name = serializers.CharField(source="exercise.name", read_only=True)
    exercise_muscle = serializers.CharField(
        source="exercise.get_muscle_group_display", read_only=True
    )

    class Meta:
        model = Progress
        fields = [
            "id",
            "exercise_name",
            "exercise_muscle",
            "reps",
            "sets",
            "weight",
            "date",
        ]


class ProgressStatsSerializer(serializers.Serializer):
    """Serializer para estadísticas de progreso."""

    exercise_id = serializers.IntegerField()
    exercise_name = serializers.CharField()
    first_record = ProgressSummarySerializer()
    latest_record = ProgressSummarySerializer()
    reps_improvement = serializers.FloatField()
    sets_improvement = serializers.FloatField()
    total_sessions = serializers.IntegerField()
