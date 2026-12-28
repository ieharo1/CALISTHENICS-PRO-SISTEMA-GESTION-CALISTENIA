from django.db.models import Q
from rest_framework import serializers

from apps.routines.models import Exercise
from apps.routines.serializers import ExerciseMiniSerializer

from .models import WorkoutSession, WorkoutSet


class WorkoutSetSerializer(serializers.ModelSerializer):
    exercise = ExerciseMiniSerializer(read_only=True)
    exercise_id = serializers.PrimaryKeyRelatedField(source="exercise", queryset=Exercise.objects.all(), write_only=True)
    id = serializers.IntegerField(required=False)

    class Meta:
        model = WorkoutSet
        fields = ["id", "exercise", "exercise_id", "order", "set_number", "reps", "weight", "target_reps", "rest_seconds", "done"]

    def validate_exercise_id(self, exercise):
        gym = self.context.get("gym")
        if exercise.gym_id not in (None, getattr(gym, "id", None)):
            raise serializers.ValidationError("Ejercicio no disponible.")
        return exercise


class WorkoutSessionListSerializer(serializers.ModelSerializer):
    member_name = serializers.CharField(source="member.user.get_full_name", read_only=True)
    member_id = serializers.IntegerField(read_only=True)
    feeling_display = serializers.CharField(source="get_feeling_display", read_only=True)
    sets_done = serializers.IntegerField(read_only=True, default=0)
    exercises_count = serializers.IntegerField(read_only=True, default=0)
    volume = serializers.FloatField(read_only=True, default=0)
    is_finished = serializers.BooleanField(read_only=True)

    class Meta:
        model = WorkoutSession
        fields = [
            "id", "title", "date", "started_at", "finished_at", "duration_minutes", "feeling", "feeling_display",
            "notes", "member_id", "member_name", "routine", "routine_day", "sets_done", "exercises_count", "volume",
            "is_finished",
        ]


class WorkoutSessionSerializer(WorkoutSessionListSerializer):
    sets = WorkoutSetSerializer(many=True, required=False)

    class Meta(WorkoutSessionListSerializer.Meta):
        fields = WorkoutSessionListSerializer.Meta.fields + ["sets"]
        read_only_fields = ["routine", "routine_day", "started_at"]

    def _save_sets(self, session, sets):
        keep = []
        for data in sets:
            set_id = data.pop("id", None)
            obj = session.sets.filter(pk=set_id).first() if set_id else None
            if obj:
                for k, v in data.items():
                    setattr(obj, k, v)
                obj.save()
            else:
                obj = WorkoutSet.objects.create(session=session, **data)
            keep.append(obj.id)
        session.sets.exclude(pk__in=keep).delete()

    def create(self, data):
        sets = data.pop("sets", [])
        session = WorkoutSession.objects.create(**data)
        self._save_sets(session, sets)
        return session

    def update(self, instance, data):
        sets = data.pop("sets", None)
        instance = super().update(instance, data)
        if sets is not None:
            self._save_sets(instance, sets)
        return instance
