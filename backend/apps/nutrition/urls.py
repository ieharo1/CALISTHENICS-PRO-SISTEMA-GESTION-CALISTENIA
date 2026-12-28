from rest_framework.routers import SimpleRouter

from .views import NutritionPlanViewSet

router = SimpleRouter()
router.register("nutrition-plans", NutritionPlanViewSet, basename="nutrition-plan")
urlpatterns = router.urls
