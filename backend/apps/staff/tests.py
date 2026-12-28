"""Personal: fichas, turnos, marcaciones y resumen de horas."""

from datetime import time, timedelta
from decimal import Decimal

from django.utils import timezone

from apps.core.testing import GymTestCase
from apps.staff.models import Employee, Shift, TimeEntry
from apps.staff.services import clock


class StaffTests(GymTestCase):
    def setUp(self):
        super().setUp()
        self.c = self.client_for(self.owner)
        self.emp = Employee.objects.create(gym=self.gym, first_name="Lucía", last_name="Paz", position="cleaning",
                                           salary=Decimal("500"), hourly_rate=Decimal("3.5"))

    def test_employee_crud_validation_and_pay_visibility(self):
        r = self.c.post("/api/v1/staff/employees/", {"first_name": "Pedro", "last_name": "Mora", "position": "reception",
                                                     "id_number": "1712345678"}, format="json")
        self.assertEqual(r.status_code, 400)
        r = self.c.post("/api/v1/staff/employees/", {"first_name": "Pedro", "last_name": "Mora", "position": "reception",
                                                     "id_number": "1710034065", "salary": "600", "member_id": self.admin.id}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(r.json()["salary"], "600.00")
        r = self.c.post("/api/v1/staff/employees/", {"first_name": "X", "last_name": "Y", "member_id": self.member.id}, format="json")
        self.assertEqual(r.status_code, 400)
        reception = self.add_person("rec@test.com", "Rita", "Recep", "reception")
        rows = self.client_for(reception).get("/api/v1/staff/employees/").json()["results"]
        self.assertTrue(rows and "salary" not in rows[0])
        self.assertEqual(self.client_for(reception).post("/api/v1/staff/employees/", {"first_name": "Z", "last_name": "Z"}, format="json").status_code, 403)

    def test_shifts_and_overlap(self):
        r = self.c.post("/api/v1/staff/shifts/", {"employee_id": self.emp.id, "weekday": 0, "start_time": "06:00", "end_time": "14:00"}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(r.json()["hours"], 8.0)
        r = self.c.post("/api/v1/staff/shifts/", {"employee_id": self.emp.id, "weekday": 0, "start_time": "12:00", "end_time": "18:00"}, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertEqual(self.client_for(self.member).get("/api/v1/staff/shifts/").status_code, 403)

    def test_clock_in_out_late_and_permissions(self):
        now = timezone.localtime()
        Shift.objects.create(gym=self.gym, employee=self.emp, weekday=now.weekday(),
                             start_time=(now - timedelta(minutes=20)).time().replace(second=0, microsecond=0), end_time=time(23, 59))
        reception = self.add_person("rec@test.com", "Rita", "Recep", "reception")
        r = self.client_for(reception).post(f"/api/v1/staff/employees/{self.emp.id}/clock/")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()["kind"], "in")
        self.assertGreaterEqual(r.json()["entry"]["late_minutes"], 19)
        self.assertIn("atraso", r.json()["message"])
        self.assertEqual(self.client_for(self.trainer).post(f"/api/v1/staff/employees/{self.emp.id}/clock/").status_code, 403)
        entry = TimeEntry.objects.get(employee=self.emp)
        entry.clock_in -= timedelta(hours=2)
        entry.save()
        r = self.client_for(reception).post(f"/api/v1/staff/employees/{self.emp.id}/clock/")
        self.assertEqual(r.json()["kind"], "out")

    def test_self_clock_and_summary(self):
        self.emp.member = self.trainer
        self.emp.save()
        c = self.client_for(self.trainer)
        self.assertEqual(c.get("/api/v1/staff/me/").json()["employee"]["name"], "Lucía Paz")
        self.assertEqual(c.post("/api/v1/staff/me/").json()["kind"], "in")
        self.assertIsNotNone(c.get("/api/v1/staff/me/").json()["open"])
        entry = TimeEntry.objects.get(employee=self.emp)
        entry.clock_in -= timedelta(hours=3)
        entry.save()
        self.assertEqual(clock(self.emp)[1], "out")
        rows = self.c.get("/api/v1/staff/employees/summary/").json()["rows"]
        self.assertEqual(rows[0]["name"], "Lucía Paz")
        self.assertIn("estimated_pay", rows[0])
        self.assertEqual(self.client_for(self.admin).get("/api/v1/staff/employees/summary/").status_code, 200)
