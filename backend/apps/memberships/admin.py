from django.contrib import admin

from .models import Payment, Plan, Subscription


@admin.register(Plan)
class PlanAdmin(admin.ModelAdmin):
    list_display = ["name", "gym", "price", "duration_days", "visits_limit", "is_active"]
    list_filter = ["gym", "is_active"]


@admin.register(Subscription)
class SubscriptionAdmin(admin.ModelAdmin):
    list_display = ["member", "plan", "start_date", "end_date", "status", "price"]
    list_filter = ["status", "gym"]
    raw_id_fields = ["member", "created_by"]


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ["member", "amount", "method", "paid_on", "subscription"]
    list_filter = ["method", "gym"]
    raw_id_fields = ["member", "subscription", "recorded_by"]
