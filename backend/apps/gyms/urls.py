from django.urls import include, path
from rest_framework.routers import SimpleRouter

from . import views

app_name = "gyms"

router = SimpleRouter()
router.register("members", views.MemberViewSet, basename="member")

urlpatterns = [
    path("settings/", views.GymSettingsView.as_view(), name="settings"),
    path("settings/regenerate-code/", views.RegenerateJoinCodeView.as_view(), name="regenerate_code"),
    path("new/", views.NewGymView.as_view(), name="new"),
    path("dashboard/", views.DashboardView.as_view(), name="dashboard"),
    path("home/", views.MemberHomeView.as_view(), name="home"),
    path("me/", views.MyGymProfileView.as_view(), name="me"),
    path("", include(router.urls)),
]
