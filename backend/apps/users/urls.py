from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from . import views

app_name = "users"

urlpatterns = [
    path("login/", views.LoginView.as_view(), name="login"),
    path("token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("logout/", views.LogoutView.as_view(), name="logout"),
    path("register-gym/", views.RegisterGymView.as_view(), name="register_gym"),
    path("join/", views.JoinGymView.as_view(), name="join"),
    path("invite/<uuid:token>/", views.InvitePreviewView.as_view(), name="invite_preview"),
    path("accept-invite/", views.AcceptInviteView.as_view(), name="accept_invite"),
    path("me/", views.MeView.as_view(), name="me"),
    path("change-password/", views.ChangePasswordView.as_view(), name="change_password"),
]
