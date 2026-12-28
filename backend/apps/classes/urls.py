from rest_framework.routers import SimpleRouter

from .views import BookingViewSet, GymClassViewSet, WaitlistViewSet

router = SimpleRouter()
router.register("classes", GymClassViewSet, basename="gymclass")
router.register("bookings", BookingViewSet, basename="booking")
router.register("waitlist", WaitlistViewSet, basename="waitlist")
urlpatterns = router.urls
