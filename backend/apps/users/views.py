"""Autenticación, alta de gimnasios y perfil."""

from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from .serializers import (
    AcceptInviteSerializer,
    ChangePasswordSerializer,
    JoinGymSerializer,
    LoginSerializer,
    RegisterGymSerializer,
    UserSerializer,
    memberships_payload,
    session_payload,
)


class LoginView(TokenObtainPairView):
    serializer_class = LoginSerializer


class _SessionCreateView(generics.GenericAPIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(session_payload(user), status=self.success_status)

    success_status = status.HTTP_201_CREATED


class RegisterGymView(_SessionCreateView):
    """Crea un gimnasio nuevo y la cuenta de su dueño."""

    serializer_class = RegisterGymSerializer


class JoinGymView(_SessionCreateView):
    """Crea la cuenta de un socio con el código del gimnasio."""

    serializer_class = JoinGymSerializer


class AcceptInviteView(_SessionCreateView):
    """El invitado define su contraseña y entra."""

    serializer_class = AcceptInviteSerializer
    success_status = status.HTTP_200_OK


class InvitePreviewView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def get(self, request, token):
        from apps.gyms.models import Invitation

        invite = Invitation.objects.select_related("member__user", "member__gym").filter(token=token).first()
        if invite is None or not invite.is_valid:
            return Response({"valid": False}, status=status.HTTP_404_NOT_FOUND)
        user = invite.member.user
        return Response(
            {
                "valid": True,
                "gym": {"name": invite.member.gym.name, "brand_color": invite.member.gym.brand_color},
                "email": user.email,
                "first_name": user.first_name,
                "last_name": user.last_name,
                "role": invite.member.role,
            }
        )


class MeView(generics.RetrieveUpdateAPIView):
    serializer_class = UserSerializer

    def get_object(self):
        return self.request.user

    def retrieve(self, request, *args, **kwargs):
        user = self.get_object()
        return Response({"user": UserSerializer(user).data, "memberships": memberships_payload(user)})


class ChangePasswordView(generics.GenericAPIView):
    serializer_class = ChangePasswordSerializer

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data["new_password"])
        request.user.save(update_fields=["password"])
        return Response({"message": "Contraseña actualizada."})


class LogoutView(APIView):
    def post(self, request):
        token = request.data.get("refresh")
        if token:
            try:
                RefreshToken(token).blacklist()
            except TokenError:
                pass
        return Response({"message": "Sesión cerrada."})
