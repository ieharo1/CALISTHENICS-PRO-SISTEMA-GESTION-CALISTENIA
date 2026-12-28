from django.contrib import admin

from .models import BodyMeasurement


@admin.register(BodyMeasurement)
class BodyMeasurementAdmin(admin.ModelAdmin):
    list_display = ["member", "date", "weight_kg", "body_fat_pct"]
    raw_id_fields = ["member", "recorded_by"]
