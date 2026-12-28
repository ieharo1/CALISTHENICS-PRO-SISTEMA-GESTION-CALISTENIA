"""Rutas principales de la API."""

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

from apps.core.views import HealthView

api_v1 = [
    path("health/", HealthView.as_view(), name="health"),
    path("auth/", include("apps.users.urls")),
    path("gym/", include("apps.gyms.urls")),
    path("", include("apps.memberships.urls")),
    path("", include("apps.attendance.urls")),
    path("", include("apps.classes.urls")),
    path("", include("apps.routines.urls")),
    path("", include("apps.workouts.urls")),
    path("", include("apps.progress.urls")),
    path("", include("apps.nutrition.urls")),
    path("", include("apps.store.urls")),
    path("", include("apps.invoicing.urls")),
    path("", include("apps.staff.urls")),
    path("", include("apps.notifications.urls")),
    path("", include("apps.community.urls")),
    path("", include("apps.crm.urls")),
    path("", include("apps.gamification.urls")),
    path("schema/", SpectacularAPIView.as_view(), name="schema"),
    path("docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="docs"),
]

admin.site.site_header = "Calisthenics Pro · Administración"
admin.site.site_title = "Calisthenics Pro"

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/", include(api_v1)),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
