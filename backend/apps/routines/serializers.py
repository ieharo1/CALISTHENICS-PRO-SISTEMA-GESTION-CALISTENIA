"""Serializers de la app de rutinas."""

from rest_framework import serializers
from .models import Exercise, Routine, RoutineExercise


class ExerciseSerializer(serializers.ModelSerializer):
    """Serializer para el modelo Exercise."""

    difficulty_display = serializers.CharField(
        source="get_difficulty_display", read_only=True
    )
    muscle_group_display = serializers.CharField(
        source="get_muscle_group_display", read_only=True
    )

    class Meta:
        model = Exercise
        fields = [
            "id",
            "name",
            "description",
            "difficulty",
            "difficulty_display",
            "muscle_group",
            "muscle_group_display",
            "image",
            "video_url",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]


class RoutineExerciseSerializer(serializers.ModelSerializer):
    """Serializer para el modelo RoutineExercise."""

    exercise = ExerciseSerializer(read_only=True)
    exercise_id = serializers.PrimaryKeyRelatedField(
        queryset=Exercise.objects.all(), source="exercise", write_only=True
    )

    class Meta:
        model = RoutineExercise
        fields = [
            "id",
            "exercise",
            "exercise_id",
            "sets",
            "reps",
            "rest_time",
            "order",
            "notes",
        ]
        read_only_fields = ["id"]


class RoutineExerciseCreateSerializer(serializers.Serializer):
    """Serializer para crear ejercicios en una rutina."""

    exercise_id = serializers.IntegerField()
    sets = serializers.IntegerField(min_value=1, default=3)
    reps = serializers.IntegerField(min_value=1, default=10)
    rest_time = serializers.IntegerField(min_value=0, default=60)
    order = serializers.IntegerField(min_value=0, default=0)
    notes = serializers.CharField(required=False, allow_blank=True, default="")


class RoutineSerializer(serializers.ModelSerializer):
    """Serializer para el modelo Routine."""

    routine_exercises = RoutineExerciseSerializer(many=True, read_only=True)
    user = serializers.StringRelatedField(read_only=True)
    total_exercises = serializers.IntegerField(read_only=True)

    class Meta:
        model = Routine
        fields = [
            "id",
            "name",
            "description",
            "user",
            "is_public",
            "created_at",
            "updated_at",
            "routine_exercises",
            "total_exercises",
        ]
        read_only_fields = ["id", "user", "created_at", "updated_at"]


class RoutineCreateSerializer(serializers.ModelSerializer):
    """Serializer para crear/actualizar rutinas."""

    exercises = RoutineExerciseCreateSerializer(many=True, required=False)

    class Meta:
        model = Routine
        fields = ["id", "name", "description", "is_public", "exercises"]
        read_only_fields = ["id"]

    def create(self, validated_data):
        """Crear rutina con ejercicios."""
        exercises_data = validated_data.pop("exercises", [])
        user = self.context["request"].user
        routine = Routine.objects.create(user=user, **validated_data)

        for exercise_data in exercises_data:
            RoutineExercise.objects.create(routine=routine, **exercise_data)

        return routine

    def update(self, instance, validated_data):
        """Actualizar rutina y sus ejercicios."""
        exercises_data = validated_data.pop("exercises", None)

        # Actualizar campos de la rutina
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        # Actualizar ejercicios si se proporcionan
        if exercises_data is not None:
            instance.routine_exercises.all().delete()
            for exercise_data in exercises_data:
                RoutineExercise.objects.create(routine=instance, **exercise_data)

        return instance
