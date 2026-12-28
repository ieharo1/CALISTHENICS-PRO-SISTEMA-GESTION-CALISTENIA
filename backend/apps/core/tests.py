from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient

from apps.gyms.models import Gym


class HealthTests(TestCase):
    def test_health(self):
        r = APIClient().get("/api/v1/health/")
        self.assertEqual(r.json()["status"], "ok")

    def test_api_schema_builds(self):
        r = APIClient().get("/api/v1/schema/")
        self.assertEqual(r.status_code, 200)


class SeedDemoTests(TestCase):
    def test_seed_demo_creates_complete_gym(self):
        call_command("seed_demo", verbosity=0)
        gym = Gym.objects.get(slug="fuerza-urbana")
        self.assertGreater(gym.members.count(), 40)
        client = APIClient()
        r = client.post("/api/v1/auth/login/", {"email": "socio@demo.com", "password": "demo12345"}, format="json")
        self.assertEqual(r.status_code, 200)
        client.credentials(HTTP_AUTHORIZATION="Bearer " + r.json()["tokens"]["access"])
        home = client.get("/api/v1/gym/home/").json()
        self.assertIsNotNone(home["week"]["routine"])
        self.assertGreater(home["streak"]["total"], 10)
