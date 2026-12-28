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


class AuditLog(models.Model):
    """Quién cambió qué y cuándo, para el dueño del gimnasio."""

    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="audit_logs")
    branch = models.ForeignKey("gyms.Branch", on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    actor = models.ForeignKey("users.User", on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    action = models.CharField("acción", max_length=40)
    target_type = models.CharField("tipo", max_length=40, blank=True)
    target_id = models.CharField("id", max_length=40, blank=True)
    summary = models.CharField("resumen", max_length=255)
    changes = models.JSONField("cambios", default=dict, blank=True)
    created_at = models.DateTimeField("fecha", auto_now_add=True, db_index=True)

    class Meta:
        verbose_name = "registro de cambios"
        verbose_name_plural = "historial de cambios"
        ordering = ["-created_at", "-id"]
        indexes = [models.Index(fields=["gym", "created_at"]), models.Index(fields=["gym", "action"])]

    def __str__(self):
        return self.summary
