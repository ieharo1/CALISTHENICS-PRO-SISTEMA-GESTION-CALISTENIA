from datetime import date

from apps.core.testing import GymTestCase
from apps.nutrition.services import bmi, bmi_category, suggest
from apps.progress.models import BodyMeasurement


class NutritionTests(GymTestCase):
    def plan_payload(self, **extra):
        data = {
            "member_id": self.member.id, "name": "Definición", "goal": "lose", "calories": 1800,
            "protein_g": 140, "carbs_g": 170, "fat_g": 60,
            "meals": [{"name": "Desayuno", "time": "07:30", "foods": "Avena\\nHuevos", "calories": 450, "protein_g": 30, "carbs_g": 50, "fat_g": 12}],
        }
        data.update(extra)
        return data

    def test_bmi_math(self):
        self.assertEqual(bmi(70, 175), 22.9)
        self.assertEqual(bmi_category(31)["key"], "obese")
        s = suggest(70, 175, 30, "male", "moderate", "lose")
        self.assertTrue(1800 < s["calories"] < 2300)
        self.assertIsNone(suggest(None, 175, 30, "male"))

    def test_trainer_assigns_plan_and_member_sees_it(self):
        r = self.client_for(self.trainer).post("/api/v1/nutrition-plans/", self.plan_payload(), format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(r.json()["meals"][0]["name"], "Desayuno")
        mine = self.client_for(self.member).get("/api/v1/nutrition-plans/mine/").json()
        self.assertEqual(mine["name"], "Definición")
        self.assertEqual(self.client_for(self.member).post("/api/v1/nutrition-plans/", self.plan_payload(), format="json").status_code, 403)
        # un plan nuevo vigente reemplaza al anterior
        self.client_for(self.trainer).post("/api/v1/nutrition-plans/", self.plan_payload(name="Volumen", goal="gain", calories=2600, protein_g=150, carbs_g=330, fat_g=75), format="json")
        self.assertEqual(self.client_for(self.member).get("/api/v1/nutrition-plans/mine/").json()["name"], "Volumen")

    def test_macros_must_match_calories(self):
        r = self.client_for(self.trainer).post("/api/v1/nutrition-plans/", self.plan_payload(calories=3500), format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("calories", r.json()["details"])

    def test_suggest_and_bmi_in_summary(self):
        self.member.height_cm = 165
        self.member.birth_date = date(1995, 5, 1)
        self.member.gender = "female"
        self.member.save()
        BodyMeasurement.objects.create(gym=self.gym, member=self.member, date=date.today(), weight_kg=60)
        r = self.client_for(self.trainer).get(f"/api/v1/nutrition-plans/suggest/?member={self.member.id}&goal=lose").json()
        self.assertEqual(r["bmi"], 22.0)
        self.assertEqual(r["missing"], [])
        self.assertGreater(r["suggestion"]["calories"], 1000)
        summary = self.client_for(self.member).get("/api/v1/measurements/summary/").json()
        self.assertEqual(summary["bmi_category"]["key"], "normal")
