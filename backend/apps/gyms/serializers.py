"""Serializers de gimnasio, personas e invitaciones."""

import uuid

from django.contrib.auth import get_user_model
from django.db import transaction
from rest_framework import serializers

from apps.core.serializers import GymScopedPrimaryKeyField
from apps.memberships.selectors import MEMBER_STATUSES

from .models import Branch, Gym, GymMember, Invitation

User = get_user_model()
PLACEHOLDER_DOMAIN = "sin-correo.local"


class GymPublicSerializer(serializers.ModelSerializer):
    class Meta:
        model = Gym
        fields = ["id", "name", "slug", "logo", "brand_color", "city", "country", "currency", "timezone"]


class GymSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = Gym
        fields = [
            "id", "name", "slug", "legal_name", "tax_id", "email", "phone", "whatsapp", "address", "city",
            "country", "timezone", "currency", "opening_hours", "logo", "brand_color", "join_code",
            "allow_self_signup", "checkin_requires_membership", "expiring_notice_days", "store_enabled",
            "vip_store_discount", "vip_guest_passes", "created_at",
        ]
        read_only_fields = ["id", "slug", "join_code", "created_at"]

    def validate_timezone(self, value):
        import zoneinfo

        try:
            zoneinfo.ZoneInfo(value)
        except Exception:
            raise serializers.ValidationError("Zona horaria no válida.")
        return value


class BranchSerializer(serializers.ModelSerializer):
    class Meta:
        model = Branch
        fields = ["id", "name", "address", "city", "phone", "opening_hours", "capacity", "color", "is_main", "is_active"]

    def validate_name(self, value):
        gym = self.context["gym"]
        qs = Branch.objects.filter(gym=gym, name__iexact=value.strip())
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("Ya hay una sede con ese nombre.")
        return value.strip()


class MyMembershipSerializer(serializers.ModelSerializer):
    gym = GymPublicSerializer(read_only=True)
    role_display = serializers.CharField(source="get_role_display", read_only=True)
    permissions = serializers.SerializerMethodField()
    branches = serializers.SerializerMethodField()
    home_branch = serializers.PrimaryKeyRelatedField(read_only=True)

    class Meta:
        model = GymMember
        fields = ["id", "role", "role_display", "code", "gym", "permissions", "branches", "home_branch"]

    def get_permissions(self, obj):
        from apps.core.access import perms_for

        return sorted(perms_for(obj))

    def get_branches(self, obj):
        """Sedes que esta persona puede elegir (para el socio, todas las activas)."""
        qs = obj.gym.branches.filter(is_active=True)
        allowed = obj.allowed_branch_ids()
        if allowed is not None:
            qs = qs.filter(id__in=allowed)
        return [{"id": b.id, "name": b.name, "color": b.color, "is_main": b.is_main} for b in qs]


class PersonSerializer(serializers.ModelSerializer):
    """Datos básicos del usuario dentro de una ficha."""

    full_name = serializers.CharField(source="get_full_name", read_only=True)
    has_login = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "email", "first_name", "last_name", "full_name", "initials", "phone", "avatar", "has_login"]

    def get_has_login(self, user):
        return user.has_usable_password()

    def to_representation(self, user):
        data = super().to_representation(user)
        if data["email"].endswith("@" + PLACEHOLDER_DOMAIN):
            data["email"] = ""
        return data


class TrainerMiniSerializer(serializers.ModelSerializer):
    name = serializers.CharField(source="user.get_full_name", read_only=True)
    initials = serializers.CharField(source="user.initials", read_only=True)

    class Meta:
        model = GymMember
        fields = ["id", "name", "initials", "role"]


class BranchMiniSerializer(serializers.ModelSerializer):
    class Meta:
        model = Branch
        fields = ["id", "name", "color"]


class MemberListSerializer(serializers.ModelSerializer):
    user = PersonSerializer(read_only=True)
    role_display = serializers.CharField(source="get_role_display", read_only=True)
    trainer = TrainerMiniSerializer(read_only=True)
    home_branch = BranchMiniSerializer(read_only=True)
    is_vip = serializers.BooleanField(read_only=True, default=False)
    membership_status = serializers.CharField(read_only=True, default="none")
    membership_status_display = serializers.SerializerMethodField()
    membership_end = serializers.DateField(read_only=True, default=None)
    rating = serializers.SerializerMethodField()

    def get_rating(self, obj):
        if obj.role == "member":
            return None
        from django.db.models import Avg, Count

        agg = obj.ratings.aggregate(avg=Avg("stars"), count=Count("id"))
        return {"avg": round(agg["avg"], 1) if agg["avg"] else None, "count": agg["count"]}

    class Meta:
        model = GymMember
        fields = [
            "rating", "id", "code", "role", "role_display", "is_active", "joined_on", "user", "trainer", "home_branch",
            "membership_status", "membership_status_display", "membership_end", "is_vip",
        ]

    def get_membership_status_display(self, obj):
        return MEMBER_STATUSES.get(getattr(obj, "membership_status", "none"), "")


class MemberDetailSerializer(MemberListSerializer):
    trainer_id = GymScopedPrimaryKeyField(
        source="trainer", queryset=GymMember.objects.filter(role__in=GymMember.STAFF_ROLES), required=False, allow_null=True, write_only=True
    )
    first_name = serializers.CharField(write_only=True, required=False)
    last_name = serializers.CharField(write_only=True, required=False, allow_blank=True)
    phone = serializers.CharField(write_only=True, required=False, allow_blank=True)
    email = serializers.EmailField(write_only=True, required=False, allow_blank=True)
    home_branch_id = GymScopedPrimaryKeyField(
        source="home_branch", queryset=Branch.objects.all(), required=False, allow_null=True, write_only=True
    )
    branch_ids = GymScopedPrimaryKeyField(
        source="branches", queryset=Branch.objects.all(), many=True, required=False, write_only=True
    )
    branches = BranchMiniSerializer(many=True, read_only=True)
    bmi = serializers.SerializerMethodField()
    age = serializers.SerializerMethodField()

    class Meta(MemberListSerializer.Meta):
        fields = MemberListSerializer.Meta.fields + [
            "birth_date", "gender", "id_number", "emergency_contact", "emergency_phone", "medical_notes",
            "goals", "notes", "weight_goal_kg", "weekly_goal", "trainer_id", "first_name", "last_name",
            "phone", "email", "created_at", "home_branch_id", "branch_ids", "branches", "height_cm", "bmi", "age",
        ]
        read_only_fields = ["code", "created_at"]

    def get_bmi(self, obj):
        from apps.nutrition.services import bmi, bmi_category

        last = obj.measurements.exclude(weight_kg__isnull=True).order_by("-date", "-id").first()
        value = bmi(last.weight_kg if last else None, obj.height_cm)
        return {"value": value, "category": bmi_category(value), "weight": float(last.weight_kg) if last else None} if value else None

    def get_age(self, obj):
        from apps.nutrition.services import age_on

        return age_on(obj.birth_date)

    def validate_role(self, role):
        request = self.context["request"]
        me = request.membership
        if role in (GymMember.Role.OWNER, GymMember.Role.ADMIN) and me.role != GymMember.Role.OWNER:
            raise serializers.ValidationError("Solo el dueño puede asignar los roles de dueño o administrador.")
        if self.instance and self.instance.role == GymMember.Role.OWNER and role != GymMember.Role.OWNER:
            owners = GymMember.objects.filter(gym=self.instance.gym, role=GymMember.Role.OWNER, is_active=True)
            if owners.count() <= 1:
                raise serializers.ValidationError("El gimnasio necesita al menos un dueño.")
        return role

    def validate_email(self, email):
        email = (email or "").strip().lower()
        if not email:
            return ""
        gym = self.context["gym"]
        qs = GymMember.objects.filter(gym=gym, user__email__iexact=email)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
            if User.objects.filter(email__iexact=email).exclude(pk=self.instance.user_id).exists():
                raise serializers.ValidationError("Ese correo ya lo usa otra cuenta.")
        if qs.exists():
            raise serializers.ValidationError("Ya hay una persona con ese correo en este gimnasio.")
        return email

    def _user_fields(self, data):
        return {k: data.pop(k) for k in ["first_name", "last_name", "phone", "email"] if k in data}

    @transaction.atomic
    def create(self, data):
        user_data = self._user_fields(data)
        if not user_data.get("first_name"):
            raise serializers.ValidationError({"first_name": "El nombre es obligatorio."})
        email = user_data.get("email") or ""
        user = User.objects.filter(email__iexact=email).first() if email else None
        if user is None:
            user = User.objects.create_user(
                email=email or f"socio-{uuid.uuid4().hex[:12]}@{PLACEHOLDER_DOMAIN}",
                password=None,
                first_name=user_data.get("first_name", ""),
                last_name=user_data.get("last_name", ""),
                phone=user_data.get("phone", ""),
            )
        branches = data.pop("branches", None)
        member = GymMember.objects.create(user=user, **data)
        if branches:
            member.branches.set(branches)
        if email and not user.has_usable_password():
            Invitation.objects.create(member=member, created_by=self.context["request"].user)
        return member

    @transaction.atomic
    def update(self, instance, data):
        user_data = self._user_fields(data)
        user = instance.user
        for key, value in user_data.items():
            if key == "email" and not value:
                continue
            setattr(user, key, value)
        if user_data:
            user.save()
        return super().update(instance, data)


class InvitationSerializer(serializers.ModelSerializer):
    url = serializers.CharField(read_only=True)
    is_valid = serializers.BooleanField(read_only=True)

    class Meta:
        model = Invitation
        fields = ["token", "url", "expires_at", "accepted_at", "is_valid", "created_at"]
