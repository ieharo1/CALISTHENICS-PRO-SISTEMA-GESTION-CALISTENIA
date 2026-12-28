from django.urls import path
from rest_framework.routers import SimpleRouter

from . import views, vip

router = SimpleRouter()
router.register("plans", views.PlanViewSet, basename="plan")
router.register("subscriptions", views.SubscriptionViewSet, basename="subscription")
router.register("payments", views.PaymentViewSet, basename="payment")

urlpatterns = [
    path("vip/", vip.VipView.as_view(), name="vip"),
    path("vip/guest-passes/", vip.GuestPassCreateView.as_view(), name="guest-pass-create"),
    path("vip/guest-passes/<int:pk>/", vip.GuestPassCreateView.as_view(), name="guest-pass-delete"),
    path("guest-passes/redeem/", vip.GuestPassRedeemView.as_view(), name="guest-pass-redeem"),
    *router.urls,
]
