from django.urls import path
from rest_framework.routers import SimpleRouter

from .views import EmailLogView, NotificationViewSet, RemindersView

router = SimpleRouter()
router.register("notifications", NotificationViewSet, basename="notification")
urlpatterns = [
    path("notifications/emails/", EmailLogView.as_view(), name="email-log"),
    path("notifications/reminders/", RemindersView.as_view(), name="reminders"),
    *router.urls,
]
