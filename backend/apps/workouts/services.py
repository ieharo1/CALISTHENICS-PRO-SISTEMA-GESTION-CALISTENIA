"""Cálculos de entrenamiento: última vez, récords, rachas y estadísticas."""

from collections import defaultdict
from datetime import timedelta
from decimal import Decimal

from django.db.models import Count, Max, Sum
from django.utils import timezone

from apps.routines.services import exercise_images

from .models import WorkoutSession, WorkoutSet


def estimated_1rm(weight, reps):
    weight = float(weight or 0)
    if weight <= 0 or reps <= 0:
        return 0
    return round(weight * (1 + reps / 30), 1)


def last_performance(member, exercise, exclude_session=None):
    """Series de la última sesión terminada donde el socio hizo este ejercicio."""
    qs = WorkoutSet.objects.filter(
        session__member=member, exercise=exercise, done=True, session__finished_at__isnull=False
    )
    if exclude_session is not None:
        qs = qs.exclude(session=exclude_session)
    last = qs.select_related("session").order_by("-session__date", "-session__id").first()
    if last is None:
        return None
    sets = qs.filter(session=last.session).order_by("set_number")
    return {
        "date": last.session.date.isoformat(),
        "sets": [{"reps": s.reps, "weight": float(s.weight)} for s in sets],
    }


def best_marks(member, exercise):
    qs = WorkoutSet.objects.filter(session__member=member, exercise=exercise, done=True)
    agg = qs.aggregate(max_weight=Max("weight"), max_reps=Max("reps"))
    best_1rm = 0
    for weight, reps in qs.filter(weight__gt=0).values_list("weight", "reps"):
        best_1rm = max(best_1rm, estimated_1rm(weight, reps))
    return {
        "max_weight": float(agg["max_weight"] or 0),
        "max_reps": agg["max_reps"] or 0,
        "estimated_1rm": best_1rm,
    }


def exercise_history(member, exercise):
    sessions = defaultdict(list)
    for s in (
        WorkoutSet.objects.filter(session__member=member, exercise=exercise, done=True)
        .select_related("session")
        .order_by("session__date")
    ):
        sessions[s.session.date].append(s)
    series = []
    for date, sets in sessions.items():
        series.append({
            "date": date.isoformat(),
            "best_weight": max(float(s.weight) for s in sets),
            "best_reps": max(s.reps for s in sets),
            "volume": round(sum(s.volume for s in sets), 1),
            "estimated_1rm": max(estimated_1rm(s.weight, s.reps) for s in sets),
        })
    return {"last": last_performance(member, exercise), "best": best_marks(member, exercise), "series": series[-30:]}


def _week_start(day):
    return day - timedelta(days=day.weekday())


def streaks(member, today=None):
    """Racha de semanas seguidas entrenando (la semana actual no rompe la racha)."""
    today = today or timezone.localdate()
    dates = set(
        WorkoutSession.objects.filter(member=member, finished_at__isnull=False).values_list("date", flat=True)
    )
    weeks = {_week_start(d) for d in dates}
    current = _week_start(today)
    this_week = sum(1 for d in dates if _week_start(d) == current)
    cursor = current if current in weeks else current - timedelta(days=7)
    week_streak = 0
    while cursor in weeks:
        week_streak += 1
        cursor -= timedelta(days=7)
    day_streak = 0
    cursor = today if today in dates else today - timedelta(days=1)
    while cursor in dates:
        day_streak += 1
        cursor -= timedelta(days=1)
    return {
        "weeks": week_streak,
        "days": day_streak,
        "this_week": this_week,
        "weekly_goal": member.weekly_goal,
        "total": len(dates),
    }


def member_stats(member, today=None):
    today = today or timezone.localdate()
    sessions = WorkoutSession.objects.filter(member=member, finished_at__isnull=False)
    year_ago = today - timedelta(days=364)
    per_day = {
        row["date"]: row["n"]
        for row in sessions.filter(date__gte=year_ago).values("date").annotate(n=Count("id"))
    }
    minutes_per_day = {
        row["date"]: row["m"] or 0
        for row in sessions.filter(date__gte=year_ago).values("date").annotate(m=Sum("duration_minutes"))
    }
    heatmap = [
        {"date": (year_ago + timedelta(days=i)).isoformat(), "count": per_day.get(year_ago + timedelta(days=i), 0),
         "minutes": minutes_per_day.get(year_ago + timedelta(days=i), 0)}
        for i in range(365)
    ]
    sets = WorkoutSet.objects.filter(session__member=member, session__finished_at__isnull=False, done=True)
    weekly = defaultdict(lambda: {"volume": 0.0, "sets": 0, "workouts": set()})
    twelve = _week_start(today) - timedelta(weeks=11)
    for s in sets.filter(session__date__gte=twelve).select_related("session"):
        w = weekly[_week_start(s.session.date)]
        w["volume"] += s.volume
        w["sets"] += 1
        w["workouts"].add(s.session_id)
    weekly_series = []
    for i in range(12):
        wk = twelve + timedelta(weeks=i)
        w = weekly.get(wk, {"volume": 0, "sets": 0, "workouts": set()})
        weekly_series.append({"week": wk.isoformat(), "volume": round(w["volume"]), "sets": w["sets"], "workouts": len(w["workouts"])})

    records = []
    by_ex = defaultdict(list)
    for s in sets.select_related("exercise", "session"):
        by_ex[s.exercise].append(s)
    for exercise, items in by_ex.items():
        best = max(items, key=lambda s: (estimated_1rm(s.weight, s.reps), float(s.weight), s.reps))
        records.append({
            "exercise_id": exercise.id,
            "exercise": exercise.name,
            "muscle_group": exercise.get_muscle_group_display(),
            "is_timed": exercise.is_timed,
            "images": exercise_images(exercise),
            "weight": float(best.weight),
            "reps": best.reps,
            "estimated_1rm": estimated_1rm(best.weight, best.reps),
            "date": best.session.date.isoformat(),
            "times": len({s.session_id for s in items}),
        })
    records.sort(key=lambda r: (-r["times"], r["exercise"]))
    muscles = defaultdict(int)
    for s in sets.filter(session__date__gte=today - timedelta(days=30)).select_related("exercise"):
        muscles[s.exercise.get_muscle_group_display()] += 1
    month_start = today.replace(day=1)
    return {
        "totals": {
            "workouts": sessions.count(),
            "this_month": sessions.filter(date__gte=month_start).count(),
            "minutes": sessions.aggregate(m=Sum("duration_minutes"))["m"] or 0,
            "sets": sets.count(),
            "volume": round(sum(float(w or 0) * r for w, r in sets.values_list("weight", "reps"))),
        },
        "streak": streaks(member, today),
        "heatmap": heatmap,
        "weekly": weekly_series,
        "records": records[:20],
        "muscles_30d": [{"muscle": k, "sets": v} for k, v in sorted(muscles.items(), key=lambda kv: -kv[1])],
    }


def start_session(member, routine_day=None, title=None, today=None):
    """Crea una sesión con las series planeadas y los pesos de la última vez."""
    today = today or timezone.localdate()
    session = WorkoutSession.objects.create(
        gym=member.gym,
        member=member,
        routine=routine_day.routine if routine_day else None,
        routine_day=routine_day,
        title=title or (routine_day.name if routine_day else "Entrenamiento libre"),
        date=today,
        started_at=timezone.now(),
    )
    if routine_day:
        for item in routine_day.exercises.select_related("exercise").all():
            last = last_performance(member, item.exercise)
            target = f"{item.reps_min}" if item.reps_min == item.reps_max else f"{item.reps_min}-{item.reps_max}"
            for n in range(1, item.sets + 1):
                prev = last["sets"][n - 1] if last and len(last["sets"]) >= n else (last["sets"][-1] if last else None)
                weight = prev["weight"] if prev else (item.target_weight or Decimal("0"))
                WorkoutSet.objects.create(
                    session=session, exercise=item.exercise, order=item.order, set_number=n,
                    reps=prev["reps"] if prev else item.reps_max, weight=weight, target_reps=target,
                    rest_seconds=item.rest_seconds,
                )
    return session
