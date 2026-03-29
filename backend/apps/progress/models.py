"""Modelos de la app de progreso."""

from django.db import models
from django.conf import settings


class Progress(models.Model):
    """Modelo para registrar el progreso del usuario en ejercicios."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="progress_records",
        verbose_name="usuario",
    )
    exercise = models.ForeignKey(
        "routines.Exercise",
        on_delete=models.CASCADE,
        related_name="progress_records",
        verbose_name="ejercicio",
    )
    reps = models.PositiveIntegerField("repeticiones")
    sets = models.PositiveIntegerField("series")
    weight = models.DecimalField(
        "peso (kg)", max_digits=6, decimal_places=2, null=True, blank=True
    )
    date = models.DateField("fecha")
    notes = models.TextField("notas", blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "progreso"
        verbose_name_plural = "progresos"
        ordering = ["-date"]
        indexes = [
            models.Index(fields=["user", "exercise", "-date"]),
        ]

    def __str__(self):
        return f"{self.user.username} - {self.exercise.name} - {self.date}"

    @property
    def total_volume(self):
        """Calcular volumen total (reps * sets * peso)."""
        if self.weight:
            return self.reps * self.sets * float(self.weight)
        return self.reps * self.sets
