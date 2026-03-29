"""URLs de la app de progreso."""

from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import ProgressViewSet

app_name = "progress"

router = DefaultRouter()
router.register(r"", ProgressViewSet, basename="progress")

urlpatterns = [
    path("", include(router.urls)),
]
