from django.contrib import admin

from .models import ClassBooking, GymClass


@admin.register(GymClass)
class GymClassAdmin(admin.ModelAdmin):
    list_display = ["name", "gym", "weekday", "start_time", "capacity", "is_active"]
    list_filter = ["gym", "weekday", "is_active"]


@admin.register(ClassBooking)
class ClassBookingAdmin(admin.ModelAdmin):
    list_display = ["gym_class", "member", "date", "status"]
    list_filter = ["status", "gym"]
    raw_id_fields = ["member"]
