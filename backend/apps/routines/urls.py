from rest_framework.routers import SimpleRouter

from .views import AssignmentViewSet, ExerciseViewSet, RoutineViewSet

router = SimpleRouter()
router.register("exercises", ExerciseViewSet, basename="exercise")
router.register("routines", RoutineViewSet, basename="routine")
router.register("assignments", AssignmentViewSet, basename="assignment")
urlpatterns = router.urls
