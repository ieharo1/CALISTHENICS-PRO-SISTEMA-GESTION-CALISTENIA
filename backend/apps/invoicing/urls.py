from django.urls import path
from rest_framework.routers import SimpleRouter

from .views import InvoiceSettingsView, InvoiceViewSet

router = SimpleRouter()
router.register("invoices", InvoiceViewSet, basename="invoice")
urlpatterns = [path("invoices/settings/", InvoiceSettingsView.as_view(), name="invoice-settings"), *router.urls]
