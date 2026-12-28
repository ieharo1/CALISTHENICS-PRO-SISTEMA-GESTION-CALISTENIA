from rest_framework.routers import SimpleRouter

from .views import PostViewSet, RatingViewSet, SponsorViewSet

router = SimpleRouter()
router.register("posts", PostViewSet, basename="post")
router.register("sponsors", SponsorViewSet, basename="sponsor")
router.register("ratings", RatingViewSet, basename="rating")
urlpatterns = router.urls
