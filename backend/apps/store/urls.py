from rest_framework.routers import SimpleRouter

from .views import OrderViewSet, ProductViewSet

router = SimpleRouter()
router.register("store/products", ProductViewSet, basename="product")
router.register("store/orders", OrderViewSet, basename="order")
urlpatterns = router.urls
