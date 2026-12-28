"""Catálogo de logros: qué mide cada uno, cuánto pide y cómo se ve."""

from django.db.models import Sum
from django.utils import timezone

# código, métrica, meta, título, descripción, ícono, nivel
ACHIEVEMENTS = [
    ("visit_1", "visits", 1, "Primer paso", "Tu primera entrada al gimnasio.", "footprints", "bronze"),
    ("visit_10", "visits", 10, "Ya eres de aquí", "10 entradas al gimnasio.", "door-open", "bronze"),
    ("visit_50", "visits", 50, "De la casa", "50 entradas al gimnasio.", "house", "silver"),
    ("visit_100", "visits", 100, "Leyenda del gym", "100 entradas al gimnasio.", "crown", "gold"),
    ("workout_1", "workouts", 1, "Primer entreno", "Registraste tu primer entreno en la app.", "dumbbell", "bronze"),
    ("workout_10", "workouts", 10, "Agarrando ritmo", "10 entrenos registrados.", "activity", "bronze"),
    ("workout_25", "workouts", 25, "Constancia", "25 entrenos registrados.", "flame", "silver"),
    ("workout_50", "workouts", 50, "Máquina", "50 entrenos registrados.", "zap", "gold"),
    ("streak_4", "week_streak", 4, "Un mes sin fallar", "Entrenaste 4 semanas seguidas.", "calendar-check", "silver"),
    ("streak_12", "week_streak", 12, "Imparable", "Entrenaste 12 semanas seguidas.", "trophy", "gold"),
    ("reps_1000", "reps", 1000, "Mil repeticiones", "Sumaste 1.000 repeticiones en tus entrenos.", "repeat", "bronze"),
    ("reps_10000", "reps", 10000, "Diez mil", "Sumaste 10.000 repeticiones en tus entrenos.", "medal", "gold"),
    ("class_5", "classes", 5, "Buen compañero", "Fuiste a 5 clases grupales.", "users", "bronze"),
    ("class_20", "classes", 20, "Alma de la clase", "Fuiste a 20 clases grupales.", "party-popper", "silver"),
    ("early_10", "early", 10, "Madrugador", "10 entradas antes de las 7 de la mañana.", "sunrise", "silver"),
    ("year_1", "days_member", 365, "Un año con nosotros", "Cumpliste un año como socio.", "cake", "gold"),
]
TIERS = {"bronze": "Bronce", "silver": "Plata", "gold": "Oro"}
BY_CODE = {a[0]: a for a in ACHIEVEMENTS}

POINTS = {"visit": 10, "workout": 15, "class": 10, "achievement": 50}


def metrics(member, today=None):
    from apps.workouts.models import WorkoutSet
    from apps.workouts.services import streaks

    today = today or timezone.localdate()
    checkins = member.checkins.all()
    early = sum(1 for at in checkins.values_list("checked_in_at", flat=True) if timezone.localtime(at).hour < 7)
    return {
        "visits": checkins.count(),
        "workouts": member.workout_sessions.filter(finished_at__isnull=False).count(),
        "week_streak": streaks(member, today)["weeks"],
        "reps": WorkoutSet.objects.filter(session__member=member, session__finished_at__isnull=False, done=True)
        .aggregate(r=Sum("reps"))["r"] or 0,
        "classes": member.bookings.filter(status="attended").count(),
        "early": early,
        "days_member": (today - member.joined_on).days,
    }


def progress(member, unlocked=None, today=None):
    """Lista de logros con su avance. ``unlocked`` es {código: fecha}."""
    m = metrics(member, today)
    unlocked = unlocked if unlocked is not None else dict(member.achievements.values_list("code", "unlocked_at"))
    out = []
    for code, metric, goal, title, desc, icon, tier in ACHIEVEMENTS:
        value = m[metric]
        out.append({"code": code, "title": title, "description": desc, "icon": icon, "tier": tier, "tier_display": TIERS[tier],
                    "goal": goal, "value": min(value, goal), "unlocked_at": unlocked.get(code), "unlocked": code in unlocked})
    return out, m


def sync(member, notify=True, at=None):
    """Desbloquea lo que ya cumple. Devuelve los logros nuevos."""
    from apps.notifications.services import notify as send

    from .models import MemberAchievement

    if member.role != "member":
        return []
    have = set(member.achievements.values_list("code", flat=True))
    m = metrics(member)
    new = []
    for code, metric, goal, title, desc, *_ in ACHIEVEMENTS:
        if code not in have and m[metric] >= goal:
            MemberAchievement.objects.create(gym=member.gym, member=member, code=code, unlocked_at=at or timezone.now())
            new.append(BY_CODE[code])
    if new and notify:
        if len(new) == 1:
            title, body = f"Logro desbloqueado: {new[0][3]}", new[0][4]
        else:
            title, body = f"Desbloqueaste {len(new)} logros", ", ".join(a[3] for a in new) + "."
        send([member], kind="training", title=title, body=body, link="/logros", email=False)
    return new


def month_start(today=None):
    today = today or timezone.localdate()
    return today.replace(day=1)
