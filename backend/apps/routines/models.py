"""Biblioteca de ejercicios, rutinas por días y asignación a socios."""

from django.conf import settings
from django.db import models

from apps.core.models import TimeStampedModel


class Exercise(TimeStampedModel):
    class Difficulty(models.TextChoices):
        BEGINNER = "beginner", "Principiante"
        INTERMEDIATE = "intermediate", "Intermedio"
        ADVANCED = "advanced", "Avanzado"

    class MuscleGroup(models.TextChoices):
        CHEST = "chest", "Pecho"
        BACK = "back", "Espalda"
        SHOULDERS = "shoulders", "Hombros"
        ARMS = "arms", "Brazos"
        CORE = "core", "Core"
        LEGS = "legs", "Piernas"
        GLUTES = "glutes", "Glúteos"
        FULL_BODY = "full_body", "Cuerpo completo"
        CARDIO = "cardio", "Cardio"

    class Equipment(models.TextChoices):
        BODYWEIGHT = "bodyweight", "Peso corporal"
        BAR = "bar", "Barra de dominadas"
        PARALLETTES = "parallettes", "Paralelas"
        RINGS = "rings", "Anillas"
        DUMBBELL = "dumbbell", "Mancuernas"
        BARBELL = "barbell", "Barra olímpica"
        KETTLEBELL = "kettlebell", "Pesa rusa"
        MACHINE = "machine", "Máquina"
        BAND = "band", "Banda elástica"

    class Pattern(models.TextChoices):
        """Patrón de movimiento: decide la ilustración animada del ejercicio."""

        PUSH = "push", "Empuje"
        PULL = "pull", "Tracción"
        SQUAT = "squat", "Sentadilla"
        HINGE = "hinge", "Bisagra de cadera"
        LUNGE = "lunge", "Zancada"
        CORE = "core", "Core"
        HOLD = "hold", "Isométrico"
        DIP = "dip", "Fondos"
        CARDIO = "cardio", "Cardio"
        ROW = "row", "Remo"
        BENT_ROW = "bentrow", "Remo inclinado"
        CURL = "curl", "Curl"
        PRESS = "press", "Press vertical"
        HANG = "hang", "Colgado"
        BRIDGE = "bridge", "Puente de cadera"

    gym = models.ForeignKey(
        "gyms.Gym",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="exercises",
        help_text="Vacío = ejercicio de la biblioteca general",
    )
    name = models.CharField("nombre", max_length=100)
    description = models.TextField("descripción", blank=True)
    instructions = models.TextField("cómo hacerlo (un paso por línea)", blank=True)
    difficulty = models.CharField("dificultad", max_length=20, choices=Difficulty.choices, default=Difficulty.BEGINNER)
    muscle_group = models.CharField("grupo muscular", max_length=20, choices=MuscleGroup.choices)
    secondary_muscles = models.CharField("músculos secundarios", max_length=120, blank=True)
    equipment = models.CharField("equipo", max_length=20, choices=Equipment.choices, default=Equipment.BODYWEIGHT)
    pattern = models.CharField("patrón", max_length=10, choices=Pattern.choices, default=Pattern.PUSH)
    is_timed = models.BooleanField("se mide en segundos", default=False)
    image = models.ImageField("imagen", upload_to="exercises/", null=True, blank=True)
    media = models.JSONField(
        "ilustraciones",
        default=list,
        blank=True,
        help_text="Archivos de la carpeta /ejercicios/ del frontend; dos archivos se muestran como animación",
    )
    video_url = models.URLField("video", blank=True)

    class Meta:
        verbose_name = "ejercicio"
        verbose_name_plural = "ejercicios"
        ordering = ["muscle_group", "difficulty", "name"]
        constraints = [models.UniqueConstraint(fields=["gym", "name"], name="unique_exercise_name_per_gym")]

    def __str__(self):
        return self.name


class Routine(TimeStampedModel):
    class Level(models.TextChoices):
        BEGINNER = "beginner", "Principiante"
        INTERMEDIATE = "intermediate", "Intermedio"
        ADVANCED = "advanced", "Avanzado"

    class Goal(models.TextChoices):
        STRENGTH = "strength", "Fuerza"
        HYPERTROPHY = "hypertrophy", "Masa muscular"
        FAT_LOSS = "fat_loss", "Bajar grasa"
        SKILLS = "skills", "Habilidades de calistenia"
        ENDURANCE = "endurance", "Resistencia"
        GENERAL = "general", "Acondicionamiento general"

    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="routines")
    name = models.CharField("nombre", max_length=100)
    description = models.TextField("descripción", blank=True)
    level = models.CharField("nivel", max_length=20, choices=Level.choices, default=Level.BEGINNER)
    goal = models.CharField("objetivo", max_length=20, choices=Goal.choices, default=Goal.GENERAL)
    weeks = models.PositiveSmallIntegerField("duración (semanas)", default=4)
    is_template = models.BooleanField("plantilla del gimnasio", default=True)
    created_by = models.ForeignKey(
        "gyms.GymMember", on_delete=models.SET_NULL, null=True, blank=True, related_name="routines_created"
    )

    class Meta:
        verbose_name = "rutina"
        verbose_name_plural = "rutinas"
        ordering = ["-updated_at"]

    def __str__(self):
        return self.name


class RoutineDay(models.Model):
    WEEKDAYS = [(0, "Lunes"), (1, "Martes"), (2, "Miércoles"), (3, "Jueves"), (4, "Viernes"), (5, "Sábado"), (6, "Domingo")]

    routine = models.ForeignKey(Routine, on_delete=models.CASCADE, related_name="days")
    name = models.CharField("nombre", max_length=80)
    weekday = models.PositiveSmallIntegerField("día de la semana", choices=WEEKDAYS, null=True, blank=True)
    order = models.PositiveSmallIntegerField("orden", default=0)
    notes = models.TextField("notas", blank=True)

    class Meta:
        verbose_name = "día de rutina"
        verbose_name_plural = "días de rutina"
        ordering = ["order", "id"]

    def __str__(self):
        return f"{self.routine.name} · {self.name}"


class RoutineExercise(models.Model):
    day = models.ForeignKey(RoutineDay, on_delete=models.CASCADE, related_name="exercises")
    exercise = models.ForeignKey(Exercise, on_delete=models.PROTECT, related_name="routine_items")
    order = models.PositiveSmallIntegerField("orden", default=0)
    sets = models.PositiveSmallIntegerField("series", default=3)
    reps_min = models.PositiveSmallIntegerField("reps mínimas (o segundos)", default=8)
    reps_max = models.PositiveSmallIntegerField("reps máximas (o segundos)", default=12)
    target_weight = models.DecimalField("peso objetivo (kg)", max_digits=6, decimal_places=2, null=True, blank=True)
    rest_seconds = models.PositiveSmallIntegerField("descanso (s)", default=90)
    notes = models.CharField("indicaciones", max_length=200, blank=True)

    class Meta:
        verbose_name = "ejercicio de la rutina"
        verbose_name_plural = "ejercicios de la rutina"
        ordering = ["order", "id"]


class RoutineAssignment(TimeStampedModel):
    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="assignments")
    routine = models.ForeignKey(Routine, on_delete=models.CASCADE, related_name="assignments")
    member = models.ForeignKey("gyms.GymMember", on_delete=models.CASCADE, related_name="assignments")
    assigned_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    start_date = models.DateField("inicio")
    end_date = models.DateField("fin", null=True, blank=True)
    is_active = models.BooleanField("vigente", default=True)
    notes = models.TextField("mensaje del entrenador", blank=True)

    class Meta:
        verbose_name = "rutina asignada"
        verbose_name_plural = "rutinas asignadas"
        ordering = ["-is_active", "-start_date"]
