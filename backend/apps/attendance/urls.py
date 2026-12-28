from rest_framework.routers import SimpleRouter

from .views import CheckInViewSet

router = SimpleRouter()
router.register("checkins", CheckInViewSet, basename="checkin")
urlpatterns = router.urls
