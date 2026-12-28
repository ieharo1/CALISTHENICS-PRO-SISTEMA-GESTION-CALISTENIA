"""Notificaciones dentro de la app y registro de correos.

Los correos salen por el backend de correo de Django. Por defecto es el de consola:
se escriben en el registro del servidor y no se envía nada a nadie.
"""

from django.db import models


class Notification(models.Model):
    class Kind(models.TextChoices):
        NEWS = "news", "Novedad"
        PROMO = "promo", "Promoción"
        EVENT = "event", "Evento"
        MEMBERSHIP = "membership", "Membresía"
        ORDER = "order", "Tienda"
        INVOICE = "invoice", "Factura"
        TRAINING = "training", "Entrenamiento"
        BIRTHDAY = "birthday", "Cumpleaños"
        GUEST = "guest", "Invitados"
        STAFF = "staff", "Equipo"
        CLASS = "class", "Clases"

    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="notifications")
    recipient = models.ForeignKey("gyms.GymMember", on_delete=models.CASCADE, related_name="notifications")
    kind = models.CharField(max_length=20, choices=Kind.choices)
    title = models.CharField(max_length=160)
    body = models.TextField(blank=True)
    link = models.CharField(max_length=200, blank=True)
    read_at = models.DateTimeField(null=True, blank=True)
    emailed = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [models.Index(fields=["recipient", "read_at"])]


class EmailLog(models.Model):
    """Copia de cada correo que el sistema intentó enviar, para revisarlos en modo de prueba."""

    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="email_logs")
    to = models.EmailField()
    subject = models.CharField(max_length=200)
    body = models.TextField()
    kind = models.CharField(max_length=20, blank=True)
    backend = models.CharField(max_length=80)
    status = models.CharField(max_length=20, default="sent")
    error = models.CharField(max_length=200, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
