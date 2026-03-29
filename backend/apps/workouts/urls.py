"""URLs de la app de entrenamientos."""

from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import WorkoutLogViewSet

app_name = "workouts"

router = DefaultRouter()
router.register(r"logs", WorkoutLogViewSet, basename="workoutlog")

urlpatterns = [
    path("", include(router.urls)),
]
