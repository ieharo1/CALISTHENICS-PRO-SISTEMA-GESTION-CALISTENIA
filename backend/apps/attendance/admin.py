from django.contrib import admin

from .models import CheckIn


@admin.register(CheckIn)
class CheckInAdmin(admin.ModelAdmin):
    list_display = ["member", "gym", "checked_in_at", "source"]
    list_filter = ["source", "gym"]
    raw_id_fields = ["member", "recorded_by"]
