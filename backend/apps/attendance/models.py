"""Registro de asistencia (check-in) en recepción o desde la app."""

from django.conf import settings
from django.db import models
from django.utils import timezone


class CheckIn(models.Model):
    class Source(models.TextChoices):
        DESK = "desk", "Recepción"
        APP = "app", "App del socio"
        CLASS = "class", "Clase"
        QR = "qr", "Código QR"

    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="checkins")
    member = models.ForeignKey("gyms.GymMember", on_delete=models.CASCADE, related_name="checkins", verbose_name="socio")
    branch = models.ForeignKey("gyms.Branch", on_delete=models.SET_NULL, null=True, blank=True, related_name="checkins", verbose_name="sede")
    checked_in_at = models.DateTimeField("hora de entrada", default=timezone.now)
    source = models.CharField("origen", max_length=10, choices=Source.choices, default=Source.DESK)
    note = models.CharField("nota", max_length=200, blank=True)
    forced = models.BooleanField("pasó sin membresía vigente", default=False)
    recorded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")

    class Meta:
        verbose_name = "asistencia"
        verbose_name_plural = "asistencias"
        ordering = ["-checked_in_at"]
        indexes = [models.Index(fields=["gym", "checked_in_at"]), models.Index(fields=["member", "checked_in_at"])]

    def __str__(self):
        return f"{self.member} · {self.checked_in_at:%Y-%m-%d %H:%M}"
