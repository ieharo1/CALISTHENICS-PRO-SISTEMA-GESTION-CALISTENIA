"""Piezas comunes de los modelos."""

from django.db import models


class TimeStampedModel(models.Model):
    created_at = models.DateTimeField("creado", auto_now_add=True)
    updated_at = models.DateTimeField("actualizado", auto_now=True)

    class Meta:
        abstract = True


class GymScopedModel(TimeStampedModel):
    """Modelo que pertenece a un gimnasio (inquilino)."""

    gym = models.ForeignKey(
        "gyms.Gym", on_delete=models.CASCADE, related_name="+", verbose_name="gimnasio"
    )

    class Meta:
        abstract = True
