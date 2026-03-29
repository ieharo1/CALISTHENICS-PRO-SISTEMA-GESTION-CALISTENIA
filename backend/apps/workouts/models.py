"""Modelos de la app de entrenamientos."""

from django.db import models
from django.conf import settings


class WorkoutLog(models.Model):
    """Modelo para registrar sesiones de entrenamiento."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="workout_logs",
        verbose_name="usuario",
    )
    routine = models.ForeignKey(
        "routines.Routine",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="workout_logs",
        verbose_name="rutina",
    )
    date = models.DateField("fecha")
    start_time = models.TimeField("hora de inicio", null=True, blank=True)
    end_time = models.TimeField("hora de fin", null=True, blank=True)
    duration_minutes = models.PositiveIntegerField(
        "duración (minutos)", null=True, blank=True
    )
    notes = models.TextField("notas", blank=True)
    feeling = models.CharField(
        "cómo me sentí",
        max_length=20,
        choices=[
            ("great", "Excelente"),
            ("good", "Bien"),
            ("normal", "Normal"),
            ("bad", "Mal"),
            ("terrible", "Terrible"),
        ],
        blank=True,
    )
    calories_burned = models.PositiveIntegerField(
        "calorías quemadas", null=True, blank=True
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "registro de entrenamiento"
        verbose_name_plural = "registros de entrenamiento"
        ordering = ["-date", "-start_time"]

    def __str__(self):
        return f"Entrenamiento de {self.user.username} - {self.date}"

    @property
    def total_exercises(self):
        """Retornar el total de ejercicios realizados."""
        return self.workout_exercises.count()


class WorkoutExercise(models.Model):
    """Modelo para ejercicios realizados en una sesión de entrenamiento."""

    workout = models.ForeignKey(
        WorkoutLog,
        on_delete=models.CASCADE,
        related_name="workout_exercises",
        verbose_name="entrenamiento",
    )
    exercise = models.ForeignKey(
        "routines.Exercise",
        on_delete=models.CASCADE,
        related_name="workout_exercises",
        verbose_name="ejercicio",
    )
    sets_completed = models.PositiveIntegerField("series completadas")
    reps_completed = models.PositiveIntegerField("repeticiones completadas")
    weight_used = models.DecimalField(
        "peso utilizado (kg)", max_digits=6, decimal_places=2, null=True, blank=True
    )
    rest_time_taken = models.PositiveIntegerField(
        "tiempo de descanso (segundos)", null=True, blank=True
    )
    notes = models.TextField("notas", blank=True)
    order = models.PositiveIntegerField("orden", default=0)

    class Meta:
        verbose_name = "ejercicio del entrenamiento"
        verbose_name_plural = "ejercicios del entrenamiento"
        ordering = ["order"]

    def __str__(self):
        return f"{self.exercise.name} en entrenamiento del {self.workout.date}"
