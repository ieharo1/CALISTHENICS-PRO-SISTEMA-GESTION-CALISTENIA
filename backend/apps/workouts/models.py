"""Sesiones de entrenamiento con series reales (peso y repeticiones)."""

from django.db import models

from apps.core.models import TimeStampedModel


class WorkoutSession(TimeStampedModel):
    class Feeling(models.TextChoices):
        GREAT = "great", "Excelente"
        GOOD = "good", "Bien"
        OK = "ok", "Normal"
        TIRED = "tired", "Cansado"
        BAD = "bad", "Mal"

    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="workout_sessions")
    member = models.ForeignKey("gyms.GymMember", on_delete=models.CASCADE, related_name="workout_sessions")
    routine = models.ForeignKey("routines.Routine", on_delete=models.SET_NULL, null=True, blank=True, related_name="sessions")
    routine_day = models.ForeignKey(
        "routines.RoutineDay", on_delete=models.SET_NULL, null=True, blank=True, related_name="sessions"
    )
    title = models.CharField("título", max_length=100)
    date = models.DateField("fecha")
    started_at = models.DateTimeField("inicio", null=True, blank=True)
    finished_at = models.DateTimeField("fin", null=True, blank=True)
    duration_minutes = models.PositiveIntegerField("duración (min)", null=True, blank=True)
    feeling = models.CharField("cómo se sintió", max_length=10, choices=Feeling.choices, blank=True)
    notes = models.TextField("notas", blank=True)

    class Meta:
        verbose_name = "sesión de entrenamiento"
        verbose_name_plural = "sesiones de entrenamiento"
        ordering = ["-date", "-started_at", "-id"]
        indexes = [models.Index(fields=["member", "date"])]

    def __str__(self):
        return f"{self.title} · {self.date}"

    @property
    def is_finished(self):
        return self.finished_at is not None


class WorkoutSet(models.Model):
    session = models.ForeignKey(WorkoutSession, on_delete=models.CASCADE, related_name="sets")
    exercise = models.ForeignKey("routines.Exercise", on_delete=models.PROTECT, related_name="logged_sets")
    order = models.PositiveSmallIntegerField("orden del ejercicio", default=0)
    set_number = models.PositiveSmallIntegerField("serie", default=1)
    reps = models.PositiveSmallIntegerField("reps (o segundos)", default=0)
    weight = models.DecimalField("peso extra (kg)", max_digits=6, decimal_places=2, default=0)
    target_reps = models.CharField("objetivo", max_length=20, blank=True)
    rest_seconds = models.PositiveSmallIntegerField("descanso (s)", default=90)
    done = models.BooleanField("hecha", default=False)

    class Meta:
        verbose_name = "serie"
        verbose_name_plural = "series"
        ordering = ["order", "set_number", "id"]

    @property
    def volume(self):
        return float(self.weight or 0) * self.reps
