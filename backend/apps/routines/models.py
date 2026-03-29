"""Modelos de la app de rutinas y ejercicios."""

from django.db import models
from django.conf import settings


class Exercise(models.Model):
    """Modelo para ejercicios de calistenia."""

    DIFFICULTY_CHOICES = [
        ("beginner", "Principiante"),
        ("intermediate", "Intermedio"),
        ("advanced", "Avanzado"),
    ]

    MUSCLE_GROUP_CHOICES = [
        ("chest", "Pecho"),
        ("back", "Espalda"),
        ("shoulders", "Hombros"),
        ("arms", "Brazos"),
        ("core", "Core/Abdominales"),
        ("legs", "Piernas"),
        ("full_body", "Cuerpo completo"),
        ("cardio", "Cardio"),
    ]

    name = models.CharField("nombre", max_length=100, unique=True)
    description = models.TextField("descripción", blank=True)
    difficulty = models.CharField(
        "dificultad", max_length=20, choices=DIFFICULTY_CHOICES, default="beginner"
    )
    muscle_group = models.CharField(
        "grupo muscular", max_length=20, choices=MUSCLE_GROUP_CHOICES
    )
    image = models.ImageField("imagen", upload_to="exercises/", null=True, blank=True)
    video_url = models.URLField("URL del video", blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "ejercicio"
        verbose_name_plural = "ejercicios"
        ordering = ["muscle_group", "difficulty", "name"]

    def __str__(self):
        return f"{self.name} ({self.get_difficulty_display()})"


class Routine(models.Model):
    """Modelo para rutinas de entrenamiento."""

    name = models.CharField("nombre", max_length=100)
    description = models.TextField("descripción", blank=True)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="routines",
        verbose_name="usuario",
    )
    is_public = models.BooleanField("pública", default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "rutina"
        verbose_name_plural = "rutinas"
        ordering = ["-created_at"]
        unique_together = ["name", "user"]

    def __str__(self):
        return f"{self.name} - {self.user.username}"

    @property
    def total_exercises(self):
        """Retornar el total de ejercicios en la rutina."""
        return self.routine_exercises.count()


class RoutineExercise(models.Model):
    """Modelo intermedio para la relación Rutina-Ejercicio."""

    routine = models.ForeignKey(
        Routine,
        on_delete=models.CASCADE,
        related_name="routine_exercises",
        verbose_name="rutina",
    )
    exercise = models.ForeignKey(
        Exercise,
        on_delete=models.CASCADE,
        related_name="routine_exercises",
        verbose_name="ejercicio",
    )
    sets = models.PositiveIntegerField("series", default=3)
    reps = models.PositiveIntegerField("repeticiones", default=10)
    rest_time = models.PositiveIntegerField("tiempo de descanso (segundos)", default=60)
    order = models.PositiveIntegerField("orden", default=0)
    notes = models.TextField("notas", blank=True)

    class Meta:
        verbose_name = "ejercicio de rutina"
        verbose_name_plural = "ejercicios de rutina"
        ordering = ["order"]
        unique_together = ["routine", "exercise"]

    def __str__(self):
        return f"{self.exercise.name} en {self.routine.name}"
