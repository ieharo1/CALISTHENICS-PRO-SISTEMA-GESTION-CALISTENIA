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
    return {
        "current": current,
        "date": latest.date.isoformat() if latest else None,
        "change_30d": round(current - float(month_ago.weight_kg), 1) if latest and month_ago and month_ago != latest else 0,
        "goal": goal,
        "to_goal": round(current - goal, 1) if current is not None and goal is not None else None,
        "series": series,
    }
