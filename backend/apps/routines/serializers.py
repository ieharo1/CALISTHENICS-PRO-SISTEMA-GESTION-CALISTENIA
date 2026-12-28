from django.db import transaction
from rest_framework import serializers

from apps.core.serializers import GymScopedPrimaryKeyField
from apps.gyms.models import GymMember
from apps.memberships.serializers import MemberMiniSerializer

from .models import Exercise, Routine, RoutineAssignment, RoutineDay, RoutineExercise


MEDIA_ROOT_URL = "/ejercicios/"


class ExerciseImagesMixin:
    def get_images(self, obj):
        return [MEDIA_ROOT_URL + name for name in (obj.media or []) if isinstance(name, str)]


class ExerciseSerializer(ExerciseImagesMixin, serializers.ModelSerializer):
    difficulty_display = serializers.CharField(source="get_difficulty_display", read_only=True)
    muscle_group_display = serializers.CharField(source="get_muscle_group_display", read_only=True)
    equipment_display = serializers.CharField(source="get_equipment_display", read_only=True)
    pattern_display = serializers.CharField(source="get_pattern_display", read_only=True)
    is_custom = serializers.SerializerMethodField()
    steps = serializers.SerializerMethodField()
    images = serializers.SerializerMethodField()

    class Meta:
        model = Exercise
        fields = [
            "id", "name", "description", "instructions", "steps", "difficulty", "difficulty_display", "muscle_group",
            "muscle_group_display", "secondary_muscles", "equipment", "equipment_display", "pattern", "pattern_display",
            "is_timed", "image", "images", "video_url", "is_custom",
        ]

    def get_is_custom(self, obj):
        return obj.gym_id is not None

    def get_steps(self, obj):
        return [line.strip() for line in obj.instructions.splitlines() if line.strip()]

    def validate_name(self, value):
        gym = self.context["gym"]
        qs = Exercise.objects.filter(name__iexact=value, gym__in=[gym]) | Exercise.objects.filter(name__iexact=value, gym__isnull=True)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("Ya existe un ejercicio con ese nombre.")
        return value


class ExerciseMiniSerializer(ExerciseImagesMixin, serializers.ModelSerializer):
    muscle_group_display = serializers.CharField(source="get_muscle_group_display", read_only=True)
    equipment_display = serializers.CharField(source="get_equipment_display", read_only=True)
    images = serializers.SerializerMethodField()

    class Meta:
        model = Exercise
        fields = ["id", "name", "muscle_group", "muscle_group_display", "equipment", "equipment_display", "pattern", "is_timed", "difficulty", "images"]


class ExerciseQueryset(serializers.PrimaryKeyRelatedField):
    def get_queryset(self):
        from django.db.models import Q

        gym = self.context.get("gym")
        return Exercise.objects.filter(Q(gym__isnull=True) | Q(gym=gym))


class RoutineExerciseSerializer(serializers.ModelSerializer):
    exercise = ExerciseMiniSerializer(read_only=True)
    exercise_id = ExerciseQueryset(source="exercise", write_only=True)

    class Meta:
        model = RoutineExercise
        fields = ["id", "exercise", "exercise_id", "order", "sets", "reps_min", "reps_max", "target_weight", "rest_seconds", "notes"]
        read_only_fields = ["id"]

    def validate(self, attrs):
        if attrs.get("reps_max", 0) < attrs.get("reps_min", 0):
            attrs["reps_max"] = attrs["reps_min"]
        return attrs


class RoutineDaySerializer(serializers.ModelSerializer):
    exercises = RoutineExerciseSerializer(many=True, required=False)
    weekday_display = serializers.CharField(source="get_weekday_display", read_only=True, default=None)

    class Meta:
        model = RoutineDay
        fields = ["id", "name", "weekday", "weekday_display", "order", "notes", "exercises"]
        read_only_fields = ["id"]


class RoutineListSerializer(serializers.ModelSerializer):
    level_display = serializers.CharField(source="get_level_display", read_only=True)
    goal_display = serializers.CharField(source="get_goal_display", read_only=True)
    created_by_name = serializers.CharField(source="created_by.user.get_full_name", read_only=True, default=None)
    days_count = serializers.IntegerField(read_only=True, default=0)
    exercises_count = serializers.IntegerField(read_only=True, default=0)
    assigned_count = serializers.IntegerField(read_only=True, default=0)
    weekdays = serializers.SerializerMethodField()

    class Meta:
        model = Routine
        fields = [
            "id", "name", "description", "level", "level_display", "goal", "goal_display", "weeks", "is_template",
            "created_by_name", "days_count", "exercises_count", "assigned_count", "weekdays", "updated_at",
        ]

    def get_weekdays(self, obj):
        return sorted({d.weekday for d in obj.days.all() if d.weekday is not None})


class RoutineSerializer(RoutineListSerializer):
    days = RoutineDaySerializer(many=True, required=False)

    class Meta(RoutineListSerializer.Meta):
        fields = RoutineListSerializer.Meta.fields + ["days"]

    def _save_days(self, routine, days):
        routine.days.all().delete()
        for d_index, day in enumerate(days):
            items = day.pop("exercises", [])
            day.setdefault("order", d_index)
            day_obj = RoutineDay.objects.create(routine=routine, **day)
            for e_index, item in enumerate(items):
                item.setdefault("order", e_index)
                RoutineExercise.objects.create(day=day_obj, **item)

    @transaction.atomic
    def create(self, data):
        days = data.pop("days", [])
        routine = Routine.objects.create(**data)
        self._save_days(routine, days)
        return routine

    @transaction.atomic
    def update(self, instance, data):
        days = data.pop("days", None)
        instance = super().update(instance, data)
        if days is not None:
            self._save_days(instance, days)
        return instance


class AssignmentSerializer(serializers.ModelSerializer):
    routine = RoutineListSerializer(read_only=True)
    routine_id = GymScopedPrimaryKeyField(source="routine", queryset=Routine.objects.all(), write_only=True)
    member = MemberMiniSerializer(read_only=True)
    member_id = GymScopedPrimaryKeyField(source="member", queryset=GymMember.objects.all(), write_only=True)
    assigned_by_name = serializers.CharField(source="assigned_by.get_full_name", read_only=True, default=None)

    class Meta:
        model = RoutineAssignment
        fields = [
            "id", "routine", "routine_id", "member", "member_id", "start_date", "end_date", "is_active", "notes",
            "assigned_by_name", "created_at",
        ]
        read_only_fields = ["created_at"]
