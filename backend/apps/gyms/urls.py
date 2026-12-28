from django.urls import include, path
from rest_framework.routers import SimpleRouter

from . import insights, views
from .search import SearchView
from .setup import SetupView

app_name = "gyms"

router = SimpleRouter()
router.register("members", views.MemberViewSet, basename="member")
router.register("branches", views.BranchViewSet, basename="branch")

urlpatterns = [
    path("settings/", views.GymSettingsView.as_view(), name="settings"),
    path("settings/regenerate-code/", views.RegenerateJoinCodeView.as_view(), name="regenerate_code"),
    path("new/", views.NewGymView.as_view(), name="new"),
    path("dashboard/", views.DashboardView.as_view(), name="dashboard"),
    path("home/", views.MemberHomeView.as_view(), name="home"),
    path("me/", views.MyGymProfileView.as_view(), name="me"),
    path("me/pass/", insights.MemberPassView.as_view(), name="pass"),
    path("permissions/", views.RolePermissionsView.as_view(), name="permissions"),
    path("alerts/", insights.AlertsView.as_view(), name="alerts"),
    path("reports/", insights.ReportsView.as_view(), name="reports"),
    path("reports/export/", insights.ReportExportView.as_view(), name="reports_export"),
    path("audit/", insights.AuditLogView.as_view(), name="audit"),
    path("search/", SearchView.as_view(), name="search"),
    path("setup/", SetupView.as_view(), name="setup"),
    path("", include(router.urls)),
]
