"""Cálculos de IMC y requerimiento calórico."""

from datetime import date
from decimal import Decimal

ACTIVITY = {"sedentary": 1.2, "light": 1.375, "moderate": 1.55, "high": 1.725, "athlete": 1.9}
ACTIVITY_LABELS = {
    "sedentary": "Sedentario", "light": "Entrena 1 a 2 días", "moderate": "Entrena 3 a 4 días",
    "high": "Entrena 5 a 6 días", "athlete": "Doble turno o trabajo físico",
}


def bmi(weight_kg, height_cm):
    if not weight_kg or not height_cm:
        return None
    m = float(height_cm) / 100
    if m <= 0:
        return None
    return round(float(weight_kg) / (m * m), 1)


def bmi_category(value):
    """Categorías de la OMS para adultos."""
    if value is None:
        return None
    if value < 18.5:
        return {"key": "under", "label": "Bajo peso", "tone": "blue"}
    if value < 25:
        return {"key": "normal", "label": "Peso saludable", "tone": "green"}
    if value < 30:
        return {"key": "over", "label": "Sobrepeso", "tone": "amber"}
    return {"key": "obese", "label": "Obesidad", "tone": "red"}


def age_on(birth_date, today=None):
    if not birth_date:
        return None
    today = today or date.today()
    return today.year - birth_date.year - ((today.month, today.day) < (birth_date.month, birth_date.day))


def suggest(weight_kg, height_cm, age, sex, activity="moderate", goal="maintain"):
    """Calorías y macros sugeridos con la fórmula de Mifflin-St Jeor.

    Devuelve None si faltan datos. Es una sugerencia para que el entrenador ajuste.
    """
    if not weight_kg or not height_cm or not age:
        return None
    w, h = float(weight_kg), float(height_cm)
    base = 10 * w + 6.25 * h - 5 * age + (5 if sex == "male" else -161 if sex == "female" else -78)
    tdee = base * ACTIVITY.get(activity, 1.55)
    factor = {"lose": 0.8, "maintain": 1.0, "gain": 1.12}.get(goal, 1.0)
    calories = int(round(tdee * factor / 10) * 10)
    protein = int(round(w * (2.0 if goal != "maintain" else 1.7)))
    fat = int(round(calories * 0.27 / 9))
    carbs = max(0, int(round((calories - protein * 4 - fat * 9) / 4)))
    return {
        "bmr": int(round(base)), "tdee": int(round(tdee)), "calories": calories,
        "protein_g": protein, "carbs_g": carbs, "fat_g": fat,
        "water_l": float(Decimal(str(round(w * 0.035, 1)))),
    }
