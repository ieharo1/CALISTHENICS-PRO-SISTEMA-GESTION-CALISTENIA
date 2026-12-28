"""Serializers de la app de entrenamientos."""

from rest_framework import serializers
from .models import WorkoutLog, WorkoutExercise
from apps.routines.models import Exercise
from apps.routines.serializers import ExerciseSerializer


class WorkoutExerciseSerializer(serializers.ModelSerializer):
    """Serializer para WorkoutExercise."""

    exercise = ExerciseSerializer(read_only=True)
    exercise_id = serializers.PrimaryKeyRelatedField(
        queryset=Exercise.objects.all(), source="exercise", write_only=True
    )

    class Meta:
        model = WorkoutExercise
        fields = [
            "id",
            "exercise",
            "exercise_id",
            "sets_completed",
            "reps_completed",
            "weight_used",
            "rest_time_taken",
            "notes",
            "order",
        ]
        read_only_fields = ["id"]

    def __init__(self, *args, **kwargs):
        """Inicializar con queryset dinámico de ejercicios."""
        super().__init__(*args, **kwargs)
        from apps.routines.models import Exercise

        self.fields["exercise_id"].queryset = Exercise.objects.all()


class WorkoutExerciseCreateSerializer(serializers.Serializer):
    """Serializer para crear ejercicios en un entrenamiento."""

    exercise_id = serializers.IntegerField()
    sets_completed = serializers.IntegerField(min_value=1)
    reps_completed = serializers.IntegerField(min_value=1)
    weight_used = serializers.DecimalField(
        max_digits=6, decimal_places=2, required=False, allow_null=True
    )
    rest_time_taken = serializers.IntegerField(required=False, allow_null=True)
    notes = serializers.CharField(required=False, allow_blank=True, default="")
    order = serializers.IntegerField(min_value=0, default=0)


class WorkoutLogSerializer(serializers.ModelSerializer):
    """Serializer para WorkoutLog."""

    user = serializers.StringRelatedField(read_only=True)
    workout_exercises = WorkoutExerciseSerializer(many=True, read_only=True)
    total_exercises = serializers.IntegerField(read_only=True)
    routine_name = serializers.CharField(source="routine.name", read_only=True)

    class Meta:
        model = WorkoutLog
        fields = [
            "id",
            "user",
            "routine",
            "routine_name",
            "date",
            "start_time",
            "end_time",
            "duration_minutes",
            "notes",
            "feeling",
            "calories_burned",
            "workout_exercises",
            "total_exercises",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "user", "created_at", "updated_at"]


class WorkoutLogCreateSerializer(serializers.ModelSerializer):
    """Serializer para crear/actualizar registros de entrenamiento."""

    exercises = WorkoutExerciseCreateSerializer(many=True, required=False)

    class Meta:
        model = WorkoutLog
        fields = [
            "id",
            "routine",
            "date",
            "start_time",
            "end_time",
            "duration_minutes",
            "notes",
            "feeling",
            "calories_burned",
            "exercises",
        ]
        read_only_fields = ["id"]

    def create(self, validated_data):
        """Crear registro de entrenamiento con ejercicios."""
        exercises_data = validated_data.pop("exercises", [])
        user = self.context["request"].user
        workout = WorkoutLog.objects.create(user=user, **validated_data)

        for exercise_data in exercises_data:
            WorkoutExercise.objects.create(workout=workout, **exercise_data)

        return workout

    def update(self, instance, validated_data):
        """Actualizar registro de entrenamiento."""
        exercises_data = validated_data.pop("exercises", None)

        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        if exercises_data is not None:
            instance.workout_exercises.all().delete()
            for exercise_data in exercises_data:
                WorkoutExercise.objects.create(workout=instance, **exercise_data)

        return instance


class WorkoutLogSummarySerializer(serializers.ModelSerializer):
    """Serializer resumido para listas de entrenamientos."""

    routine_name = serializers.CharField(source="routine.name", read_only=True)
    total_exercises = serializers.IntegerField(read_only=True)

    class Meta:
        model = WorkoutLog
        fields = [
            "id",
            "routine_name",
            "date",
            "duration_minutes",
            "feeling",
            "total_exercises",
        ]
