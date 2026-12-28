"""Evaluaciones físicas: peso corporal y medidas."""

from django.conf import settings
from django.db import models

from apps.core.models import TimeStampedModel


class BodyMeasurement(TimeStampedModel):
    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="measurements")
    member = models.ForeignKey("gyms.GymMember", on_delete=models.CASCADE, related_name="measurements")
    date = models.DateField("fecha")
    weight_kg = models.DecimalField("peso (kg)", max_digits=5, decimal_places=1, null=True, blank=True)
    body_fat_pct = models.DecimalField("grasa corporal (%)", max_digits=4, decimal_places=1, null=True, blank=True)
    muscle_mass_kg = models.DecimalField("masa muscular (kg)", max_digits=5, decimal_places=1, null=True, blank=True)
    chest_cm = models.DecimalField("pecho (cm)", max_digits=5, decimal_places=1, null=True, blank=True)
    waist_cm = models.DecimalField("cintura (cm)", max_digits=5, decimal_places=1, null=True, blank=True)
    hips_cm = models.DecimalField("cadera (cm)", max_digits=5, decimal_places=1, null=True, blank=True)
    arm_cm = models.DecimalField("brazo (cm)", max_digits=5, decimal_places=1, null=True, blank=True)
    thigh_cm = models.DecimalField("muslo (cm)", max_digits=5, decimal_places=1, null=True, blank=True)
    notes = models.CharField("notas", max_length=200, blank=True)
    recorded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")

    class Meta:
        verbose_name = "medición"
        verbose_name_plural = "mediciones"
        ordering = ["-date", "-id"]
        indexes = [models.Index(fields=["member", "date"])]

    def __str__(self):
        return f"{self.member} · {self.date}"
