"""Clases grupales con horario semanal y reservas por fecha."""

from django.db import models

from apps.core.models import TimeStampedModel


class GymClass(TimeStampedModel):
    WEEKDAYS = [(0, "Lunes"), (1, "Martes"), (2, "Miércoles"), (3, "Jueves"), (4, "Viernes"), (5, "Sábado"), (6, "Domingo")]

    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="classes")
    name = models.CharField("nombre", max_length=80)
    description = models.TextField("descripción", blank=True)
    trainer = models.ForeignKey(
        "gyms.GymMember", on_delete=models.SET_NULL, null=True, blank=True, related_name="classes_led", verbose_name="entrenador"
    )
    weekday = models.PositiveSmallIntegerField("día", choices=WEEKDAYS)
    start_time = models.TimeField("hora de inicio")
    duration_minutes = models.PositiveSmallIntegerField("duración (min)", default=60)
    capacity = models.PositiveSmallIntegerField("cupos", default=20)
    room = models.CharField("sala", max_length=60, blank=True)
    branch = models.ForeignKey("gyms.Branch", on_delete=models.SET_NULL, null=True, blank=True, related_name="classes", verbose_name="sede")
    color = models.CharField("color", max_length=7, default="#F97316")
    is_active = models.BooleanField("activa", default=True)

    class Meta:
        verbose_name = "clase"
        verbose_name_plural = "clases"
        ordering = ["weekday", "start_time"]

    def __str__(self):
        return f"{self.name} · {self.get_weekday_display()} {self.start_time:%H:%M}"


class ClassBooking(TimeStampedModel):
    class Status(models.TextChoices):
        BOOKED = "booked", "Reservada"
        ATTENDED = "attended", "Asistió"
        CANCELLED = "cancelled", "Cancelada"
        NO_SHOW = "no_show", "No asistió"

    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="bookings")
    gym_class = models.ForeignKey(GymClass, on_delete=models.CASCADE, related_name="bookings", verbose_name="clase")
    member = models.ForeignKey("gyms.GymMember", on_delete=models.CASCADE, related_name="bookings", verbose_name="socio")
    date = models.DateField("fecha")
    status = models.CharField("estado", max_length=10, choices=Status.choices, default=Status.BOOKED)

    class Meta:
        verbose_name = "reserva"
        verbose_name_plural = "reservas"
        ordering = ["date", "gym_class__start_time"]
        constraints = [models.UniqueConstraint(fields=["gym_class", "member", "date"], name="unique_booking")]


class WaitlistEntry(models.Model):
    """Lista de espera de una clase llena. Cuando alguien cancela, el primero de la fila entra solo."""

    class Status(models.TextChoices):
        WAITING = "waiting", "En espera"
        PROMOTED = "promoted", "Entró a la clase"
        LEFT = "left", "Salió de la lista"

    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="waitlist")
    gym_class = models.ForeignKey(GymClass, on_delete=models.CASCADE, related_name="waitlist", verbose_name="clase")
    member = models.ForeignKey("gyms.GymMember", on_delete=models.CASCADE, related_name="waitlist", verbose_name="socio")
    date = models.DateField("fecha")
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.WAITING)
    created_at = models.DateTimeField(auto_now_add=True)
    promoted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        verbose_name = "lista de espera"
        ordering = ["created_at", "id"]
        constraints = [
            models.UniqueConstraint(fields=["gym_class", "member", "date"], condition=models.Q(status="waiting"),
                                    name="unique_waiting_entry"),
        ]
