"""Plan semanal del socio a partir de su rutina asignada."""

from datetime import timedelta

from django.db.models import Q
from django.utils import timezone

from .models import RoutineAssignment


def exercise_images(exercise):
    return ["/ejercicios/" + n for n in (exercise.media or []) if isinstance(n, str)]


def active_assignment(member, today=None):
    today = today or timezone.localdate()
    return (
        RoutineAssignment.objects.select_related("routine")
        .prefetch_related("routine__days__exercises__exercise")
        .filter(member=member, is_active=True, start_date__lte=today)
        .filter(Q(end_date__isnull=True) | Q(end_date__gte=today))
        .order_by("-start_date", "-id")
        .first()
    )


def day_summary(day):
    if day is None:
        return None
    items = list(day.exercises.all())
    return {
        "id": day.id,
        "name": day.name,
        "weekday": day.weekday,
        "exercises": len(items),
        "sets": sum(i.sets for i in items),
        "muscles": sorted({i.exercise.get_muscle_group_display() for i in items}),
        "estimated_minutes": round(sum(i.sets * (45 + i.rest_seconds) for i in items) / 60),
        "items": [
            {
                "name": i.exercise.name,
                "sets": i.sets,
                "reps": f"{i.reps_min}-{i.reps_max}" if i.reps_max and i.reps_max != i.reps_min else str(i.reps_min),
                "is_timed": i.exercise.is_timed,
                "images": exercise_images(i.exercise),
            }
            for i in items
        ],
    }


def week_plan(member, today=None):
    """Los 7 días de la semana actual con lo planeado y lo hecho."""
    from apps.workouts.models import WorkoutSession

    today = today or timezone.localdate()
    monday = today - timedelta(days=today.weekday())
    assignment = active_assignment(member, today)
    days_by_weekday = {}
    unscheduled = []
    if assignment:
        for d in assignment.routine.days.all():
            if d.weekday is None:
                unscheduled.append(d)
            else:
                days_by_weekday.setdefault(d.weekday, d)
    sessions = {}
    for s in WorkoutSession.objects.filter(member=member, date__range=(monday, monday + timedelta(days=6))):
        sessions.setdefault(s.date, []).append(s)
    days = []
    for i in range(7):
        date = monday + timedelta(days=i)
        done = [s for s in sessions.get(date, []) if s.finished_at]
        days.append({
            "date": date.isoformat(),
            "weekday": i,
            "is_today": date == today,
            "planned": day_summary(days_by_weekday.get(i)),
            "done": bool(done),
            "session_id": done[0].id if done else None,
        })
    today_day = days_by_weekday.get(today.weekday())
    # sin día fijo: sugerimos el siguiente día de la rutina en orden
    if today_day is None and unscheduled:
        done_ids = set(
            WorkoutSession.objects.filter(member=member, routine=assignment.routine, finished_at__isnull=False)
            .order_by("-date")
            .values_list("routine_day_id", flat=True)[:1]
        )
        order = [d.id for d in unscheduled]
        last = next(iter(done_ids), None)
        idx = (order.index(last) + 1) % len(order) if last in order else 0
        today_day = unscheduled[idx]
    next_day = None
    if today_day is None:
        for offset in range(1, 8):
            d = days_by_weekday.get((today.weekday() + offset) % 7)
            if d:
                next_day = {**day_summary(d), "date": (today + timedelta(days=offset)).isoformat()}
                break
    in_progress = WorkoutSession.objects.filter(member=member, finished_at__isnull=True, date__gte=today - timedelta(days=1)).first()
    return {
        "routine": {"id": assignment.routine.id, "name": assignment.routine.name, "notes": assignment.notes} if assignment else None,
        "days": days,
        "today": day_summary(today_day),
        "next": next_day,
        "today_done": any(d["done"] for d in days if d["is_today"]),
        "in_progress_session": in_progress.id if in_progress else None,
    }
