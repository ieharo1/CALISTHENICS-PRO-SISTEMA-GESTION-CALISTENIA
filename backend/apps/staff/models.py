"""Personal del gimnasio: fichas, horarios semanales y marcaciones de entrada y salida."""

from datetime import datetime, timedelta

from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.utils import timezone

from apps.core.models import TimeStampedModel


class Employee(TimeStampedModel):
    class Position(models.TextChoices):
        MANAGER = "manager", "Administración"
        RECEPTION = "reception", "Recepción"
        TRAINER = "trainer", "Entrenador"
        NUTRITION = "nutrition", "Nutrición"
        CLEANING = "cleaning", "Limpieza"
        MAINTENANCE = "maintenance", "Mantenimiento"
        SALES = "sales", "Ventas"

    class Contract(models.TextChoices):
        FULL = "full", "Tiempo completo"
        PART = "part", "Medio tiempo"
        HOURLY = "hourly", "Por horas"
        SERVICES = "services", "Servicios profesionales"

    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="employees")
    member = models.OneToOneField("gyms.GymMember", on_delete=models.SET_NULL, null=True, blank=True, related_name="employee",
                                  help_text="Su cuenta en el sistema, si tiene una")
    branch = models.ForeignKey("gyms.Branch", on_delete=models.SET_NULL, null=True, blank=True, related_name="employees")
    first_name = models.CharField("nombre", max_length=80)
    last_name = models.CharField("apellido", max_length=80)
    id_number = models.CharField("cédula", max_length=20, blank=True)
    position = models.CharField("cargo", max_length=20, choices=Position.choices, default=Position.TRAINER)
    contract = models.CharField("contrato", max_length=20, choices=Contract.choices, default=Contract.FULL)
    phone = models.CharField("teléfono", max_length=30, blank=True)
    email = models.EmailField("correo", blank=True)
    hire_date = models.DateField("fecha de ingreso", null=True, blank=True)
    salary = models.DecimalField("sueldo mensual", max_digits=10, decimal_places=2, null=True, blank=True, validators=[MinValueValidator(0)])
    hourly_rate = models.DecimalField("valor por hora", max_digits=8, decimal_places=2, null=True, blank=True, validators=[MinValueValidator(0)])
    color = models.CharField(max_length=7, default="#F97316")
    notes = models.TextField("notas", blank=True)
    is_active = models.BooleanField("activo", default=True)

    class Meta:
        verbose_name = "empleado"
        ordering = ["first_name", "last_name"]

    def __str__(self):
        return self.full_name

    @property
    def full_name(self):
        return f"{self.first_name} {self.last_name}".strip()


class Shift(models.Model):
    """Turno semanal que se repite cada semana."""

    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="shifts")
    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name="shifts")
    branch = models.ForeignKey("gyms.Branch", on_delete=models.SET_NULL, null=True, blank=True, related_name="shifts")
    weekday = models.PositiveSmallIntegerField("día", help_text="0 = lunes")
    start_time = models.TimeField("entrada")
    end_time = models.TimeField("salida")

    class Meta:
        ordering = ["weekday", "start_time"]

    @property
    def hours(self):
        start = datetime.combine(datetime.today(), self.start_time)
        end = datetime.combine(datetime.today(), self.end_time)
        if end <= start:
            end += timedelta(days=1)
        return round((end - start).total_seconds() / 3600, 2)


class TimeEntry(models.Model):
    """Una marcación: entrada y, cuando sale, salida."""

    class Source(models.TextChoices):
        SELF = "self", "Desde su cuenta"
        DESK = "desk", "Recepción"
        MANUAL = "manual", "Corrección manual"

    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="time_entries")
    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name="time_entries")
    branch = models.ForeignKey("gyms.Branch", on_delete=models.SET_NULL, null=True, blank=True, related_name="time_entries")
    clock_in = models.DateTimeField("entrada")
    clock_out = models.DateTimeField("salida", null=True, blank=True)
    source = models.CharField(max_length=10, choices=Source.choices, default=Source.DESK)
    late_minutes = models.PositiveIntegerField("minutos de atraso", default=0)
    notes = models.CharField("notas", max_length=200, blank=True)
    recorded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")

    class Meta:
        ordering = ["-clock_in"]

    @property
    def hours(self):
        end = self.clock_out or timezone.now()
        return round(max(0, (end - self.clock_in).total_seconds()) / 3600, 2)
