"""Recordatorios automáticos: membresías por vencer, vencidas hace poco y cumpleaños."""

from datetime import timedelta

from django.utils import timezone

from apps.gyms.models import GymMember
from apps.memberships.selectors import current_subscription, latest_subscription

from .models import Notification
from .services import notify


def _already(member, kind, title):
    today = timezone.localdate()
    return Notification.objects.filter(recipient=member, kind=kind, title=title, created_at__date=today).exists()


def run_reminders(gym):
    today = timezone.localdate()
    counts = {"expiring": 0, "expired": 0, "birthday": 0}
    members = GymMember.objects.filter(gym=gym, role="member", is_active=True).select_related("user", "gym")
    for m in members:
        sub = current_subscription(m)
        if sub and 0 <= (sub.end_date - today).days <= gym.expiring_notice_days:
            left = (sub.end_date - today).days
            title = "Tu membresía vence hoy" if left == 0 else f"Tu membresía vence en {left} días"
            if not _already(m, "membership", title):
                notify([m], kind="membership", title=title, link="/mi-membresia",
                       body=f"Tu plan {sub.plan.name} vence el {sub.end_date:%d/%m/%Y}. Renuévalo en recepción para no perder tu racha.")
                counts["expiring"] += 1
        elif sub is None:
            last = latest_subscription(m)
            if last and last.status != "cancelled" and timedelta(days=1) <= today - last.end_date <= timedelta(days=7):
                title = "Te extrañamos en el gimnasio"
                if not Notification.objects.filter(recipient=m, kind="membership", title=title, created_at__date__gte=last.end_date).exists():
                    notify([m], kind="membership", title=title, link="/mi-membresia",
                           body=f"Tu plan {last.plan.name} venció el {last.end_date:%d/%m/%Y}. Te esperamos para renovarlo.")
                    counts["expired"] += 1
        if m.birth_date and (m.birth_date.month, m.birth_date.day) == (today.month, today.day):
            title = f"¡Feliz cumpleaños, {m.user.first_name}!"
            if not _already(m, "birthday", title):
                notify([m], kind="birthday", title=title, body=f"Todo el equipo de {gym.name} te desea un gran día. Te esperamos para celebrarlo entrenando.")
                counts["birthday"] += 1
    return counts
