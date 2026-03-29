"""URLs de la app de rutinas."""

from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import ExerciseViewSet, RoutineViewSet

app_name = "routines"

router = DefaultRouter()
router.register(r"exercises", ExerciseViewSet, basename="exercise")
router.register(r"routines", RoutineViewSet, basename="routine")

urlpatterns = [
    path("", include(router.urls)),
]
