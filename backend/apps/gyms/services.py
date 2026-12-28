"""Operaciones de negocio sobre gimnasios."""

from decimal import Decimal

from django.db import transaction

from .models import Gym, GymMember

DEFAULT_PLANS = [
    {"name": "Mensual", "price": Decimal("30.00"), "duration_days": 30, "description": "Acceso libre durante un mes."},
    {"name": "Trimestral", "price": Decimal("80.00"), "duration_days": 90, "description": "Tres meses con ahorro."},
    {"name": "Anual", "price": Decimal("280.00"), "duration_days": 365, "description": "El mejor precio por mes."},
    {
        "name": "Pase diario",
        "price": Decimal("5.00"),
        "duration_days": 1,
        "visits_limit": 1,
        "description": "Una visita para probar el gimnasio.",
    },
]


@transaction.atomic
def create_gym_with_owner(owner, name, **fields):
    from apps.memberships.models import Plan

    from .models import Branch

    gym = Gym.objects.create(name=name, email=fields.pop("email", "") or owner.email, **fields)
    Branch.objects.create(gym=gym, name="Sede principal", city=gym.city, color=gym.brand_color, is_main=True)
    GymMember.objects.create(gym=gym, user=owner, role=GymMember.Role.OWNER)
    for order, plan in enumerate(DEFAULT_PLANS):
        Plan.objects.create(gym=gym, order=order, **plan)
    return gym
