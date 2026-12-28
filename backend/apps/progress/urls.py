from rest_framework.routers import SimpleRouter

from .views import MeasurementViewSet

router = SimpleRouter()
router.register("measurements", MeasurementViewSet, basename="measurement")
urlpatterns = router.urls
