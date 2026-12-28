from datetime import timedelta

from django.utils import timezone

from .models import BodyMeasurement


def weight_summary(member, days=90):
    today = timezone.localdate()
    qs = BodyMeasurement.objects.filter(member=member, weight_kg__isnull=False)
    latest = qs.order_by("-date", "-id").first()
    series = [
        {"date": d.isoformat(), "weight": float(w)}
        for d, w in qs.filter(date__gte=today - timedelta(days=days)).order_by("date").values_list("date", "weight_kg")
    ]
    month_ago = qs.filter(date__lte=today - timedelta(days=30)).order_by("-date").first() or qs.order_by("date").first()
    goal = float(member.weight_goal_kg) if member.weight_goal_kg else None
    current = float(latest.weight_kg) if latest else None
    from apps.nutrition.services import bmi, bmi_category

    bmi_value = bmi(current, member.height_cm)
    body = BodyMeasurement.objects.filter(member=member).order_by("-date", "-id")
    last_fat = body.exclude(body_fat_pct__isnull=True).first()
    last_muscle = body.exclude(muscle_mass_kg__isnull=True).first()
    last_waist = body.exclude(waist_cm__isnull=True).first()
    waist_hip = None
    last_both = body.exclude(waist_cm__isnull=True).exclude(hips_cm__isnull=True).first()
    if last_both and last_both.hips_cm:
        waist_hip = round(float(last_both.waist_cm) / float(last_both.hips_cm), 2)
    return {
        "height_cm": float(member.height_cm) if member.height_cm else None,
        "bmi": bmi_value,
        "bmi_category": bmi_category(bmi_value),
        "body_fat": float(last_fat.body_fat_pct) if last_fat else None,
        "muscle_mass": float(last_muscle.muscle_mass_kg) if last_muscle else None,
        "waist": float(last_waist.waist_cm) if last_waist else None,
        "waist_hip": waist_hip,
        "bmi_series": [
            {"date": p["date"], "bmi": bmi(p["weight"], member.height_cm)} for p in series
        ] if member.height_cm else [],
        "current": current,
        "date": latest.date.isoformat() if latest else None,
        "change_30d": round(current - float(month_ago.weight_kg), 1) if latest and month_ago and month_ago != latest else 0,
        "goal": goal,
        "to_goal": round(current - goal, 1) if current is not None and goal is not None else None,
        "series": series,
    }
