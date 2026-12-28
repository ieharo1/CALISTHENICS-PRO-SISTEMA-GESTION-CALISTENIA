"""Reglas para registrar una asistencia."""

from django.utils import timezone

from apps.memberships.selectors import current_subscription


class CheckInRejected(Exception):
    def __init__(self, message, reason):
        super().__init__(message)
        self.message = message
        self.reason = reason


def validate_access(member, branch=None):
    """Devuelve la membresía vigente o lanza CheckInRejected con el motivo."""
    if not member.is_active:
        raise CheckInRejected("Esta persona está dada de baja.", "inactive")
    if member.is_staff:
        return None
    sub = current_subscription(member)
    if member.gym.checkin_requires_membership:
        if sub is None:
            frozen = member.subscriptions.filter(status="frozen").exists()
            if frozen:
                raise CheckInRejected("La membresía está congelada.", "frozen")
            raise CheckInRejected("No tiene una membresía vigente.", "no_membership")
        if sub.visits_limit is not None and sub.visits_used >= sub.visits_limit:
            raise CheckInRejected("Ya usó todas las visitas de su plan.", "no_visits")
        if branch is not None:
            allowed = list(sub.plan.branches.values_list("id", flat=True))
            if allowed and branch.id not in allowed:
                names = ", ".join(sub.plan.branches.values_list("name", flat=True))
                raise CheckInRejected(f"Su plan solo vale en: {names}.", "wrong_branch")
    return sub


def already_checked_in_today(member):
    return member.checkins.filter(checked_in_at__date=timezone.localdate()).exists()
