from rest_framework import serializers

from apps.memberships.serializers import MemberMiniSerializer

from .models import CheckIn


class CheckInSerializer(serializers.ModelSerializer):
    member = MemberMiniSerializer(read_only=True)
    source_display = serializers.CharField(source="get_source_display", read_only=True)

    class Meta:
        model = CheckIn
        fields = ["id", "member", "checked_in_at", "source", "source_display", "note", "forced", "branch", "branch_name"]

    branch_name = serializers.CharField(source="branch.name", default=None, read_only=True)


class CheckInCreateSerializer(serializers.Serializer):
    member_id = serializers.IntegerField(required=False)
    code = serializers.CharField(required=False, allow_blank=True)
    qr = serializers.CharField(required=False, allow_blank=True)
    note = serializers.CharField(required=False, allow_blank=True, max_length=200)
    force = serializers.BooleanField(required=False, default=False)
