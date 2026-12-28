from apps.core.testing import GymTestCase
from apps.memberships.models import Plan


class CheckInTests(GymTestCase):
    def test_rejected_without_membership(self):
        r = self.client_for(self.admin).post("/api/v1/checkins/", {"code": self.member.code}, format="json")
        self.assertEqual(r.status_code, 409)
        self.assertEqual(r.json()["reason"], "no_membership")

    def test_check_in_by_code_with_active_membership(self):
        self.give_membership(self.member)
        r = self.client_for(self.admin).post("/api/v1/checkins/", {"code": self.member.code}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertFalse(r.json()["repeated_today"])
        r = self.client_for(self.admin).post("/api/v1/checkins/", {"member_id": self.member.id}, format="json")
        self.assertTrue(r.json()["repeated_today"])
        self.assertEqual(self.client_for(self.admin).get("/api/v1/checkins/today/").json()["count"], 2)

    def test_visits_limit(self):
        pack = Plan.objects.create(gym=self.gym, name="2 visitas", price=8, duration_days=30, visits_limit=2)
        self.give_membership(self.member, plan=pack)
        c = self.client_for(self.admin)
        for _ in range(2):
            self.assertEqual(c.post("/api/v1/checkins/", {"code": self.member.code}, format="json").status_code, 201)
        r = c.post("/api/v1/checkins/", {"code": self.member.code}, format="json")
        self.assertEqual(r.json()["reason"], "no_visits")

    def test_manager_can_force(self):
        r = self.client_for(self.owner).post("/api/v1/checkins/", {"code": self.member.code, "force": True}, format="json")
        self.assertEqual(r.status_code, 201)
        r = self.client_for(self.trainer).post("/api/v1/checkins/", {"code": self.member.code, "force": True}, format="json")
        self.assertEqual(r.status_code, 409)

    def test_member_self_check_in_and_unknown_code(self):
        self.give_membership(self.member)
        r = self.client_for(self.member).post("/api/v1/checkins/", {}, format="json")
        self.assertEqual(r.json()["source"], "app")
        r = self.client_for(self.admin).post("/api/v1/checkins/", {"code": "999999"}, format="json")
        self.assertEqual(r.status_code, 404)

    def test_check_in_allowed_when_gym_does_not_require_membership(self):
        self.gym.checkin_requires_membership = False
        self.gym.save()
        r = self.client_for(self.admin).post("/api/v1/checkins/", {"code": self.member.code}, format="json")
        self.assertEqual(r.status_code, 201)
