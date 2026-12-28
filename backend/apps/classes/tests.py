from datetime import time, timedelta

from django.utils import timezone

from apps.classes.models import GymClass
from apps.core.testing import GymTestCase


class ClassTests(GymTestCase):
    def setUp(self):
        super().setUp()
        self.next_day = timezone.localdate() + timedelta(days=1)
        self.klass = GymClass.objects.create(gym=self.gym, name="HIIT", weekday=self.next_day.weekday(), start_time=time(7), capacity=1)

    def test_book_cancel_and_capacity(self):
        c = self.client_for(self.member)
        r = c.post("/api/v1/bookings/", {"class_id": self.klass.id, "date": self.next_day.isoformat()}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        other = self.add_person("otro@test.com", "O", "T", "member")
        r2 = self.client_for(other).post("/api/v1/bookings/", {"class_id": self.klass.id, "date": self.next_day.isoformat()}, format="json")
        self.assertEqual(r2.status_code, 400)
        self.assertIn("llena", r2.json()["message"])
        self.assertEqual(c.delete(f"/api/v1/bookings/{r.json()['id']}/").status_code, 204)
        r3 = self.client_for(other).post("/api/v1/bookings/", {"class_id": self.klass.id, "date": self.next_day.isoformat()}, format="json")
        self.assertEqual(r3.status_code, 201)

    def test_wrong_weekday(self):
        wrong = self.next_day + timedelta(days=1)
        r = self.client_for(self.member).post("/api/v1/bookings/", {"class_id": self.klass.id, "date": wrong.isoformat()}, format="json")
        self.assertEqual(r.status_code, 400)

    def test_week_view_marks_my_booking(self):
        c = self.client_for(self.member)
        c.post("/api/v1/bookings/", {"class_id": self.klass.id, "date": self.next_day.isoformat()}, format="json")
        r = c.get(f"/api/v1/classes/week/?start={self.next_day.isoformat()}")
        items = [i for d in r.json()["days"] for i in d["classes"]]
        self.assertEqual(items[0]["booked"], 1)
        self.assertIsNotNone(items[0]["my_booking"])

    def test_class_permissions_follow_role_settings(self):
        payload = {"name": "Yoga", "weekday": 2, "start_time": "08:00", "capacity": 10}
        self.assertEqual(self.client_for(self.member).post("/api/v1/classes/", payload, format="json").status_code, 403)
        self.assertEqual(self.client_for(self.trainer).post("/api/v1/classes/", payload, format="json").status_code, 201)
        # el dueño le quita al entrenador el permiso de clases
        self.gym.role_permissions = {"trainer": ["members.view"]}
        self.gym.save()
        payload["name"] = "Pilates"
        self.assertEqual(self.client_for(self.trainer).post("/api/v1/classes/", payload, format="json").status_code, 403)
        self.assertEqual(self.client_for(self.admin).post("/api/v1/classes/", payload, format="json").status_code, 201)

    def test_attend_creates_check_in(self):
        r = self.client_for(self.member).post("/api/v1/bookings/", {"class_id": self.klass.id, "date": self.next_day.isoformat()}, format="json")
        r = self.client_for(self.trainer).post(f"/api/v1/bookings/{r.json()['id']}/attend/")
        self.assertEqual(r.json()["status"], "attended")
        self.assertEqual(self.member.checkins.count(), 1)
