"""Consultas para saber el estado de la membresía de cada socio."""

from datetime import timedelta

from django.db.models import Case, CharField, DateField, OuterRef, Q, Subquery, Value, When
from django.utils import timezone

from .models import Subscription

MEMBER_STATUSES = {
    "active": "Al día",
    "expiring": "Por vencer",
    "expired": "Vencida",
    "frozen": "Congelada",
    "none": "Sin membresía",
}


def annotate_membership_status(queryset, notice_days=7, today=None):
    """Agrega ``membership_end``, ``membership_state`` y ``membership_status`` a un queryset de GymMember."""
    today = today or timezone.localdate()
    latest = Subscription.objects.filter(member=OuterRef("pk")).exclude(status=Subscription.Status.CANCELLED).order_by(
        "-end_date", "-id"
    )
    qs = queryset.annotate(
        membership_end=Subquery(latest.values("end_date")[:1], output_field=DateField()),
        membership_state=Subquery(latest.values("status")[:1], output_field=CharField()),
    )
    soon = today + timedelta(days=notice_days)
    return qs.annotate(
        membership_status=Case(
            When(membership_end__isnull=True, then=Value("none")),
            When(membership_state=Subscription.Status.FROZEN, then=Value("frozen")),
            When(membership_end__lt=today, then=Value("expired")),
            When(membership_end__lte=soon, then=Value("expiring")),
            default=Value("active"),
            output_field=CharField(),
        )
    )


def filter_by_membership_status(queryset, status):
    if status in MEMBER_STATUSES:
        return queryset.filter(membership_status=status)
    if status == "current":  # al día o por vencer
        return queryset.filter(Q(membership_status="active") | Q(membership_status="expiring"))
    return queryset


def current_subscription(member, today=None):
    today = today or timezone.localdate()
    return (
        member.subscriptions.select_related("plan")
        .filter(status=Subscription.Status.ACTIVE, start_date__lte=today, end_date__gte=today)
        .order_by("-end_date")
        .first()
    )


def latest_subscription(member):
    return (
        member.subscriptions.select_related("plan")
        .exclude(status=Subscription.Status.CANCELLED)
        .order_by("-end_date", "-id")
        .first()
    )
