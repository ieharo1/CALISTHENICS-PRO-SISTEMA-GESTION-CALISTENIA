from django.utils import timezone
from rest_framework import serializers

from apps.classes.models import GymClass
from apps.core.serializers import GymScopedPrimaryKeyField
from apps.gyms.models import Branch, GymMember
from apps.memberships.models import Plan

from .models import Lead, LeadActivity


class LeadActivitySerializer(serializers.ModelSerializer):
    kind_display = serializers.CharField(source="get_kind_display", read_only=True)
    by = serializers.CharField(source="created_by.get_full_name", read_only=True, default=None)

    class Meta:
        model = LeadActivity
        fields = ["id", "kind", "kind_display", "text", "by", "created_at"]


class LeadSerializer(serializers.ModelSerializer):
    branch_id = GymScopedPrimaryKeyField(source="branch", queryset=Branch.objects.all(), required=False, allow_null=True)
    interest_id = GymScopedPrimaryKeyField(source="interest", queryset=Plan.objects.all(), required=False, allow_null=True)
    assigned_to_id = GymScopedPrimaryKeyField(source="assigned_to", queryset=GymMember.objects.filter(role__in=GymMember.STAFF_ROLES),
                                              required=False, allow_null=True)
    trial_class_id = GymScopedPrimaryKeyField(source="trial_class", queryset=GymClass.objects.all(), required=False, allow_null=True)
    referred_by_id = GymScopedPrimaryKeyField(source="referred_by", queryset=GymMember.objects.all(), required=False, allow_null=True)
    full_name = serializers.CharField(read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    source_display = serializers.CharField(source="get_source_display", read_only=True)
    branch_name = serializers.CharField(source="branch.name", read_only=True, default=None)
    interest_name = serializers.CharField(source="interest.name", read_only=True, default=None)
    assigned_to_name = serializers.CharField(source="assigned_to.user.get_full_name", read_only=True, default=None)
    referred_by_name = serializers.CharField(source="referred_by.user.get_full_name", read_only=True, default=None)
    trial_class_name = serializers.SerializerMethodField()
    member_id = serializers.IntegerField(read_only=True)
    overdue = serializers.SerializerMethodField()
    last_activity = serializers.SerializerMethodField()

    class Meta:
        model = Lead
        fields = ["id", "first_name", "last_name", "full_name", "phone", "email", "source", "source_display", "goal", "status",
                  "status_display", "branch_id", "branch_name", "interest_id", "interest_name", "assigned_to_id", "assigned_to_name",
                  "trial_class_id", "trial_class_name", "trial_date", "next_follow_up", "lost_reason", "notes", "member_id",
                  "referred_by_id", "referred_by_name", "won_at", "overdue", "last_activity", "created_at"]
        read_only_fields = ["id", "member_id", "won_at", "created_at"]

    def get_trial_class_name(self, obj):
        if not obj.trial_class_id:
            return None
        c = obj.trial_class
        return f"{c.name} · {c.start_time:%H:%M}"

    def get_overdue(self, obj):
        return bool(obj.next_follow_up and obj.next_follow_up < timezone.localdate() and obj.status not in ("won", "lost"))

    def get_last_activity(self, obj):
        a = next(iter(obj.activities.all()), None)
        return LeadActivitySerializer(a).data if a else None

    def validate(self, attrs):
        phone = attrs.get("phone", getattr(self.instance, "phone", ""))
        email = attrs.get("email", getattr(self.instance, "email", ""))
        if not phone and not email:
            raise serializers.ValidationError({"phone": "Anota un teléfono o un correo para poder contactarlo."})
        klass = attrs.get("trial_class", getattr(self.instance, "trial_class", None))
        day = attrs.get("trial_date", getattr(self.instance, "trial_date", None))
        if klass and day and day.weekday() != klass.weekday:
            raise serializers.ValidationError({"trial_date": f"{klass.name} es los {klass.get_weekday_display().lower()}."})
        if attrs.get("status") == "lost" and not attrs.get("lost_reason", getattr(self.instance, "lost_reason", "")):
            raise serializers.ValidationError({"lost_reason": "Anota por qué se perdió, sirve para mejorar."})
        return attrs


class PublicLeadSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=80)
    last_name = serializers.CharField(max_length=80, required=False, allow_blank=True)
    phone = serializers.CharField(max_length=30)
    email = serializers.EmailField(required=False, allow_blank=True)
    goal = serializers.CharField(max_length=200, required=False, allow_blank=True)
    branch_id = serializers.IntegerField(required=False, allow_null=True)
    website = serializers.CharField(required=False, allow_blank=True)  # trampa para bots: debe llegar vacío
