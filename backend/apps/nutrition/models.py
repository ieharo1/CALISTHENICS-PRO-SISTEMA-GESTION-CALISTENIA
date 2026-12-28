"""Planes de alimentación que el entrenador asigna al socio."""

from django.db import models

from apps.core.models import TimeStampedModel


class NutritionPlan(TimeStampedModel):
    class Goal(models.TextChoices):
        LOSE = "lose", "Bajar grasa"
        MAINTAIN = "maintain", "Mantener"
        GAIN = "gain", "Ganar masa muscular"

    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="nutrition_plans")
    member = models.ForeignKey("gyms.GymMember", on_delete=models.CASCADE, related_name="nutrition_plans", verbose_name="socio")
    created_by = models.ForeignKey(
        "gyms.GymMember", on_delete=models.SET_NULL, null=True, blank=True, related_name="nutrition_plans_created"
    )
    name = models.CharField("nombre", max_length=100)
    goal = models.CharField("objetivo", max_length=10, choices=Goal.choices, default=Goal.MAINTAIN)
    calories = models.PositiveIntegerField("calorías por día")
    protein_g = models.PositiveIntegerField("proteína (g)")
    carbs_g = models.PositiveIntegerField("carbohidratos (g)")
    fat_g = models.PositiveIntegerField("grasas (g)")
    water_l = models.DecimalField("agua (litros)", max_digits=3, decimal_places=1, default=2.5)
    notes = models.TextField("indicaciones", blank=True)
    start_date = models.DateField("desde", null=True, blank=True)
    is_active = models.BooleanField("vigente", default=True)

    class Meta:
        verbose_name = "plan de nutrición"
        verbose_name_plural = "planes de nutrición"
        ordering = ["-is_active", "-created_at"]

    def __str__(self):
        return f"{self.name} · {self.member}"


class Meal(models.Model):
    plan = models.ForeignKey(NutritionPlan, on_delete=models.CASCADE, related_name="meals")
    order = models.PositiveSmallIntegerField("orden", default=0)
    name = models.CharField("comida", max_length=60)
    time = models.TimeField("hora", null=True, blank=True)
    foods = models.TextField("alimentos (uno por línea)", blank=True)
    calories = models.PositiveIntegerField("calorías", default=0)
    protein_g = models.PositiveIntegerField("proteína (g)", default=0)
    carbs_g = models.PositiveIntegerField("carbohidratos (g)", default=0)
    fat_g = models.PositiveIntegerField("grasas (g)", default=0)

    class Meta:
        verbose_name = "comida"
        verbose_name_plural = "comidas"
        ordering = ["order", "time", "id"]

    def __str__(self):
        return self.name
