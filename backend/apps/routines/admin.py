from django.contrib import admin

from .models import Exercise, Routine, RoutineAssignment, RoutineDay, RoutineExercise


@admin.register(Exercise)
class ExerciseAdmin(admin.ModelAdmin):
    list_display = ["name", "gym", "muscle_group", "difficulty", "equipment", "pattern"]
    list_filter = ["muscle_group", "difficulty", "equipment", "pattern"]
    search_fields = ["name"]


class RoutineExerciseInline(admin.TabularInline):
    model = RoutineExercise
    extra = 0


@admin.register(RoutineDay)
class RoutineDayAdmin(admin.ModelAdmin):
    list_display = ["routine", "name", "weekday", "order"]
    inlines = [RoutineExerciseInline]


class RoutineDayInline(admin.TabularInline):
    model = RoutineDay
    extra = 0


@admin.register(Routine)
class RoutineAdmin(admin.ModelAdmin):
    list_display = ["name", "gym", "level", "goal", "is_template"]
    list_filter = ["gym", "level", "goal"]
    inlines = [RoutineDayInline]


@admin.register(RoutineAssignment)
class RoutineAssignmentAdmin(admin.ModelAdmin):
    list_display = ["routine", "member", "start_date", "is_active"]
    raw_id_fields = ["member", "assigned_by"]
