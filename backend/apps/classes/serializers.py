from rest_framework import serializers

from apps.core.serializers import GymScopedPrimaryKeyField
from apps.gyms.models import Branch, GymMember
from apps.memberships.serializers import MemberMiniSerializer

from .models import ClassBooking, GymClass, WaitlistEntry


class GymClassSerializer(serializers.ModelSerializer):
    trainer = MemberMiniSerializer(read_only=True)
    trainer_id = GymScopedPrimaryKeyField(
        source="trainer", queryset=GymMember.objects.filter(role__in=GymMember.STAFF_ROLES), required=False, allow_null=True, write_only=True
    )
    weekday_display = serializers.CharField(source="get_weekday_display", read_only=True)
    branch_id = GymScopedPrimaryKeyField(source="branch", queryset=Branch.objects.all(), required=False, allow_null=True)
    branch_name = serializers.CharField(source="branch.name", read_only=True, default=None)
    rating = serializers.SerializerMethodField()

    def get_rating(self, obj):
        from django.db.models import Avg, Count

        agg = obj.ratings.aggregate(avg=Avg("stars"), count=Count("id"))
        return {"avg": round(agg["avg"], 1) if agg["avg"] else None, "count": agg["count"]}

    class Meta:
        model = GymClass
        fields = [
            "rating", "id", "name", "description", "trainer", "trainer_id", "weekday", "weekday_display", "start_time",
            "duration_minutes", "capacity", "room", "color", "is_active", "branch_id", "branch_name",
        ]


class BookingSerializer(serializers.ModelSerializer):
    member = MemberMiniSerializer(read_only=True)
    gym_class = GymClassSerializer(read_only=True)
    class_id = GymScopedPrimaryKeyField(source="gym_class", queryset=GymClass.objects.filter(is_active=True), write_only=True)
    member_id = GymScopedPrimaryKeyField(source="member", queryset=GymMember.objects.all(), write_only=True, required=False)
    status_display = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = ClassBooking
        fields = ["id", "gym_class", "class_id", "member", "member_id", "date", "status", "status_display", "created_at"]
        read_only_fields = ["status", "created_at"]
        validators = []  # la reserva repetida se reactiva en la vista

    def validate(self, attrs):
        from django.utils import timezone

        klass, date = attrs["gym_class"], attrs["date"]
        if date.weekday() != klass.weekday:
            raise serializers.ValidationError({"date": f"Esta clase es los {klass.get_weekday_display().lower()}."})
        if date < timezone.localdate():
            raise serializers.ValidationError({"date": "No se puede reservar una fecha pasada."})
        taken = ClassBooking.objects.filter(gym_class=klass, date=date).exclude(status="cancelled").count()
        if taken >= klass.capacity:
            raise serializers.ValidationError("La clase ya está llena. Puedes anotarte en la lista de espera.")
        return attrs


class WaitlistSerializer(serializers.ModelSerializer):
    member = MemberMiniSerializer(read_only=True)
    class_id = GymScopedPrimaryKeyField(source="gym_class", queryset=GymClass.objects.filter(is_active=True), write_only=True)
    member_id = GymScopedPrimaryKeyField(source="member", queryset=GymMember.objects.all(), write_only=True, required=False)
    class_name = serializers.CharField(source="gym_class.name", read_only=True)
    start_time = serializers.TimeField(source="gym_class.start_time", read_only=True, format="%H:%M")
    position = serializers.SerializerMethodField()

    class Meta:
        model = WaitlistEntry
        fields = ["id", "class_id", "class_name", "start_time", "member", "member_id", "date", "status", "position", "created_at"]
        read_only_fields = ["status", "created_at"]
        validators = []

    def get_position(self, obj):
        from .waitlist import position

        return position(obj) if obj.status == "waiting" and obj.pk else None

    def validate(self, attrs):
        from django.utils import timezone

        klass, day = attrs["gym_class"], attrs["date"]
        if day.weekday() != klass.weekday:
            raise serializers.ValidationError({"date": f"Esta clase es los {klass.get_weekday_display().lower()}."})
        if day < timezone.localdate():
            raise serializers.ValidationError({"date": "Esa fecha ya pasó."})
        return attrs
