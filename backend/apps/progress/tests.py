from datetime import timedelta

from django.utils import timezone

from apps.core.testing import GymTestCase


class MeasurementTests(GymTestCase):
    def test_weight_log_summary_and_goal(self):
        self.member.weight_goal_kg = 70
        self.member.save()
        c = self.client_for(self.member)
        today = timezone.localdate()
        c.post("/api/v1/measurements/", {"date": (today - timedelta(days=40)).isoformat(), "weight_kg": "75.0"}, format="json")
        r = c.post("/api/v1/measurements/", {"weight_kg": "73.4"}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        s = c.get("/api/v1/measurements/summary/").json()
        self.assertEqual(s["current"], 73.4)
        self.assertEqual(s["change_30d"], -1.6)
        self.assertEqual(s["to_goal"], 3.4)
        self.assertEqual(len(s["series"]), 2)

    def test_empty_measurement_rejected(self):
        r = self.client_for(self.member).post("/api/v1/measurements/", {"notes": "nada"}, format="json")
        self.assertEqual(r.status_code, 400)

    def test_trainer_records_evaluation_for_member(self):
        r = self.client_for(self.trainer).post("/api/v1/measurements/", {"member_id": self.member.id, "weight_kg": "80", "body_fat_pct": "20"}, format="json")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.json()["member_id"], self.member.id)
        self.assertEqual(self.client_for(self.member).get("/api/v1/measurements/").json()["count"], 1)
