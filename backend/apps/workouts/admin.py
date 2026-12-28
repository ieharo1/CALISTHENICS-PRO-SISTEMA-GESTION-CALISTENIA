from django.contrib import admin

from .models import WorkoutSession, WorkoutSet


class WorkoutSetInline(admin.TabularInline):
    model = WorkoutSet
    extra = 0


@admin.register(WorkoutSession)
class WorkoutSessionAdmin(admin.ModelAdmin):
    list_display = ["title", "member", "date", "duration_minutes", "feeling"]
    list_filter = ["gym", "feeling"]
    raw_id_fields = ["member"]
    inlines = [WorkoutSetInline]
