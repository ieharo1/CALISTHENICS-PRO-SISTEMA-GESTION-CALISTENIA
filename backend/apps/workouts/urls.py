from rest_framework.routers import SimpleRouter

from .views import WorkoutSessionViewSet

router = SimpleRouter()
router.register("workouts", WorkoutSessionViewSet, basename="workout")
urlpatterns = router.urls
