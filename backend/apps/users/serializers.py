"""Serializers de cuentas, registro de gimnasios e invitaciones."""

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source="get_full_name", read_only=True)
    initials = serializers.CharField(read_only=True)

    class Meta:
        model = User
        fields = ["id", "email", "first_name", "last_name", "full_name", "initials", "phone", "avatar", "date_joined"]
        read_only_fields = ["id", "email", "date_joined"]


def memberships_payload(user):
    from apps.gyms.serializers import MyMembershipSerializer

    qs = user.gym_memberships.select_related("gym").filter(is_active=True, gym__is_active=True)
    return MyMembershipSerializer(qs, many=True).data


def session_payload(user, refresh=None):
    from rest_framework_simplejwt.tokens import RefreshToken

    refresh = refresh or RefreshToken.for_user(user)
    return {
        "user": UserSerializer(user).data,
        "memberships": memberships_payload(user),
        "tokens": {"access": str(refresh.access_token), "refresh": str(refresh)},
    }


class LoginSerializer(TokenObtainPairSerializer):
    default_error_messages = {"no_active_account": "Correo o contraseña incorrectos."}

    def validate(self, attrs):
        attrs[self.username_field] = attrs.get(self.username_field, "").strip().lower()
        super().validate(attrs)
        return session_payload(self.user)


class PasswordField(serializers.CharField):
    def __init__(self, **kwargs):
        kwargs.setdefault("write_only", True)
        kwargs.setdefault("style", {"input_type": "password"})
        kwargs.setdefault("min_length", 8)
        super().__init__(**kwargs)


class _NewAccountMixin(serializers.Serializer):
    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    email = serializers.EmailField()
    phone = serializers.CharField(max_length=30, required=False, allow_blank=True)
    password = PasswordField()

    def validate_email(self, value):
        value = value.strip().lower()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("Ya existe una cuenta con este correo. Inicia sesión.")
        return value

    def validate(self, attrs):
        user = User(email=attrs["email"], first_name=attrs["first_name"], last_name=attrs.get("last_name", ""))
        validate_password(attrs["password"], user=user)
        return attrs

    def _create_user(self, data):
        return User.objects.create_user(
            email=data["email"],
            password=data["password"],
            first_name=data["first_name"],
            last_name=data.get("last_name", ""),
            phone=data.get("phone", ""),
        )


class RegisterGymSerializer(_NewAccountMixin):
    """Alta de un gimnasio nuevo con su dueño."""

    gym_name = serializers.CharField(max_length=120)
    city = serializers.CharField(max_length=80, required=False, allow_blank=True)
    country = serializers.CharField(max_length=60, required=False, allow_blank=True, default="Ecuador")

    def create(self, data):
        from apps.gyms.services import create_gym_with_owner

        user = self._create_user(data)
        create_gym_with_owner(
            owner=user,
            name=data["gym_name"],
            city=data.get("city", ""),
            country=data.get("country") or "Ecuador",
            phone=data.get("phone", ""),
        )
        return user


class JoinGymSerializer(_NewAccountMixin):
    """Un socio crea su cuenta con el código de su gimnasio."""

    code = serializers.CharField(max_length=12)

    def validate_code(self, value):
        from apps.gyms.models import Gym

        gym = Gym.objects.filter(join_code__iexact=value.strip(), is_active=True).first()
        if gym is None:
            raise serializers.ValidationError("El código no corresponde a ningún gimnasio.")
        if not gym.allow_self_signup:
            raise serializers.ValidationError("Este gimnasio no acepta registros con código. Pide una invitación.")
        return gym

    def create(self, data):
        from apps.gyms.models import GymMember

        user = self._create_user(data)
        GymMember.objects.create(gym=data["code"], user=user, role=GymMember.Role.MEMBER)
        return user


class AcceptInviteSerializer(serializers.Serializer):
    token = serializers.UUIDField()
    password = PasswordField()
    first_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    last_name = serializers.CharField(max_length=150, required=False, allow_blank=True)

    def validate_token(self, value):
        from apps.gyms.models import Invitation

        invite = Invitation.objects.select_related("member__user", "member__gym").filter(token=value).first()
        if invite is None or not invite.is_valid:
            raise serializers.ValidationError("La invitación no es válida o ya venció.")
        return invite

    def validate(self, attrs):
        user = attrs["token"].member.user
        validate_password(attrs["password"], user=user)
        return attrs

    def create(self, data):
        from django.utils import timezone

        invite = data["token"]
        user = invite.member.user
        if data.get("first_name"):
            user.first_name = data["first_name"]
        if data.get("last_name") is not None and data.get("last_name") != "":
            user.last_name = data["last_name"]
        user.set_password(data["password"])
        user.is_active = True
        user.save()
        invite.accepted_at = timezone.now()
        invite.save(update_fields=["accepted_at"])
        return user


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(write_only=True)
    new_password = PasswordField()

    def validate_old_password(self, value):
        if not self.context["request"].user.check_password(value):
            raise serializers.ValidationError("La contraseña actual no es correcta.")
        return value

    def validate(self, attrs):
        validate_password(attrs["new_password"], user=self.context["request"].user)
        return attrs
