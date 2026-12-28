from django.urls import path
from rest_framework.routers import SimpleRouter

from .views import EmployeeViewSet, MyShiftView, ShiftViewSet, TimeEntryViewSet

router = SimpleRouter()
router.register("staff/employees", EmployeeViewSet, basename="employee")
router.register("staff/shifts", ShiftViewSet, basename="shift")
router.register("staff/time-entries", TimeEntryViewSet, basename="time-entry")
urlpatterns = [path("staff/me/", MyShiftView.as_view(), name="staff-me"), *router.urls]
