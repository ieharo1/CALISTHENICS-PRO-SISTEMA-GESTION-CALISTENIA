"""Planes, membresías vendidas y pagos registrados a mano.

No hay pasarela de pago: el gimnasio registra lo que cobra (efectivo, transferencia, tarjeta).
"""

from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models import Sum
from django.utils import timezone

from apps.core.models import TimeStampedModel


class Plan(TimeStampedModel):
    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="plans", verbose_name="gimnasio")
    name = models.CharField("nombre", max_length=80)
    description = models.TextField("descripción", blank=True)
    price = models.DecimalField("precio", max_digits=10, decimal_places=2, validators=[MinValueValidator(0)])
    duration_days = models.PositiveIntegerField("duración (días)", validators=[MinValueValidator(1)])
    visits_limit = models.PositiveIntegerField("visitas incluidas", null=True, blank=True, help_text="Vacío = ilimitado")
    includes_classes = models.BooleanField("incluye clases grupales", default=True)
    color = models.CharField("color", max_length=7, default="#F97316")
    branches = models.ManyToManyField(
        "gyms.Branch", blank=True, related_name="plans", verbose_name="sedes", help_text="Vacío = vale en todas las sedes"
    )
    is_vip = models.BooleanField("plan VIP", default=False)
    perks = models.TextField("beneficios (uno por línea)", blank=True)
    is_active = models.BooleanField("a la venta", default=True)
    order = models.PositiveSmallIntegerField("orden", default=0)

    class Meta:
        verbose_name = "plan"
        verbose_name_plural = "planes"
        ordering = ["order", "price"]
        constraints = [models.UniqueConstraint(fields=["gym", "name"], name="unique_plan_name_per_gym")]

    def __str__(self):
        return f"{self.name} ({self.gym.name})"


class Subscription(TimeStampedModel):
    """Una membresía vendida a un socio para un periodo."""

    class Status(models.TextChoices):
        ACTIVE = "active", "Activa"
        FROZEN = "frozen", "Congelada"
        CANCELLED = "cancelled", "Cancelada"

    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="subscriptions")
    member = models.ForeignKey("gyms.GymMember", on_delete=models.CASCADE, related_name="subscriptions", verbose_name="socio")
    plan = models.ForeignKey(Plan, on_delete=models.PROTECT, related_name="subscriptions", verbose_name="plan")
    start_date = models.DateField("inicio")
    end_date = models.DateField("fin")
    price = models.DecimalField("precio acordado", max_digits=10, decimal_places=2)
    discount = models.DecimalField("descuento", max_digits=10, decimal_places=2, default=Decimal("0"))
    visits_limit = models.PositiveIntegerField("visitas incluidas", null=True, blank=True)
    status = models.CharField("estado", max_length=10, choices=Status.choices, default=Status.ACTIVE)
    frozen_on = models.DateField("congelada desde", null=True, blank=True)
    notes = models.TextField("notas", blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")

    class Meta:
        verbose_name = "membresía"
        verbose_name_plural = "membresías"
        ordering = ["-end_date", "-id"]
        indexes = [models.Index(fields=["gym", "status", "end_date"])]

    def __str__(self):
        return f"{self.plan.name} · {self.member} ({self.start_date} → {self.end_date})"

    def save(self, *args, **kwargs):
        if self.end_date is None and self.start_date and self.plan_id:
            self.end_date = self.start_date + timedelta(days=self.plan.duration_days - 1)
        super().save(*args, **kwargs)

    @property
    def total_due(self):
        return max(self.price - self.discount, Decimal("0"))

    @property
    def amount_paid(self):
        if hasattr(self, "_paid"):
            return self._paid or Decimal("0")
        return self.payments.aggregate(total=Sum("amount"))["total"] or Decimal("0")

    @property
    def balance(self):
        return max(self.total_due - self.amount_paid, Decimal("0"))

    @property
    def payment_status(self):
        paid = self.amount_paid
        if paid >= self.total_due:
            return "paid"
        if paid > 0:
            return "partial"
        return "unpaid"

    @property
    def days_left(self):
        return (self.end_date - timezone.localdate()).days

    @property
    def is_current(self):
        today = timezone.localdate()
        return self.status == self.Status.ACTIVE and self.start_date <= today <= self.end_date

    @property
    def visits_used(self):
        return self.member.checkins.filter(
            checked_in_at__date__gte=self.start_date, checked_in_at__date__lte=self.end_date
        ).count()


class Payment(TimeStampedModel):
    class Method(models.TextChoices):
        CASH = "cash", "Efectivo"
        TRANSFER = "transfer", "Transferencia"
        CARD = "card", "Tarjeta"
        OTHER = "other", "Otro"

    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="payments")
    member = models.ForeignKey("gyms.GymMember", on_delete=models.CASCADE, related_name="payments", verbose_name="socio")
    subscription = models.ForeignKey(
        Subscription, on_delete=models.SET_NULL, null=True, blank=True, related_name="payments", verbose_name="membresía"
    )
    amount = models.DecimalField("monto", max_digits=10, decimal_places=2, validators=[MinValueValidator(Decimal("0.01"))])
    method = models.CharField("forma de pago", max_length=10, choices=Method.choices, default=Method.CASH)
    paid_on = models.DateField("fecha de pago", default=timezone.localdate)
    reference = models.CharField("referencia", max_length=80, blank=True)
    branch = models.ForeignKey("gyms.Branch", on_delete=models.SET_NULL, null=True, blank=True, related_name="payments", verbose_name="sede")
    notes = models.CharField("notas", max_length=200, blank=True)
    recorded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")

    class Meta:
        verbose_name = "pago"
        verbose_name_plural = "pagos"
        ordering = ["-paid_on", "-id"]
        indexes = [models.Index(fields=["gym", "paid_on"])]

    def __str__(self):
        return f"{self.amount} · {self.member} · {self.paid_on}"


def new_guest_code():
    import secrets

    return "INV-" + "".join(secrets.choice("ABCDEFGHJKLMNPQRSTUVWXYZ23456789") for _ in range(6))


class GuestPass(TimeStampedModel):
    """Pase de invitado de un socio VIP para un día."""

    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="guest_passes")
    member = models.ForeignKey("gyms.GymMember", on_delete=models.CASCADE, related_name="guest_passes", verbose_name="anfitrión")
    guest_name = models.CharField("nombre del invitado", max_length=120)
    guest_id_number = models.CharField("cédula del invitado", max_length=20, blank=True)
    date = models.DateField("día")
    code = models.CharField(max_length=12, unique=True, default=new_guest_code)
    used_at = models.DateTimeField(null=True, blank=True)
    used_branch = models.ForeignKey("gyms.Branch", on_delete=models.SET_NULL, null=True, blank=True, related_name="+")

    class Meta:
        ordering = ["-date", "-id"]
