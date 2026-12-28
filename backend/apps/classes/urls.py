from rest_framework.routers import SimpleRouter

from .views import BookingViewSet, GymClassViewSet

router = SimpleRouter()
router.register("classes", GymClassViewSet, basename="gymclass")
router.register("bookings", BookingViewSet, basename="booking")
urlpatterns = router.urls
