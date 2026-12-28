from datetime import timedelta

from django.utils import timezone

from apps.core.testing import GymTestCase
from apps.gyms.models import GymMember
from apps.gyms.services import create_gym_with_owner
from apps.memberships.models import Payment


class TenancyTests(GymTestCase):
    def setUp(self):
        super().setUp()
        other_owner = self.make_user("otro@test.com")
        self.other_gym = create_gym_with_owner(owner=other_owner, name="Otro Gym")
        self.other_member = self.add_person("ajeno@test.com", "Al", "Jeno", "member", gym=self.other_gym)

    def test_cannot_use_a_gym_you_do_not_belong_to(self):
        c = self.client_for(self.owner, gym_header=False)
        c.credentials(HTTP_X_GYM_ID=str(self.other_gym.id))
        self.assertEqual(c.get("/api/v1/gym/members/").status_code, 403)

    def test_members_are_isolated_per_gym(self):
        r = self.client_for(self.owner).get("/api/v1/gym/members/")
        ids = {m["id"] for m in r.json()["results"]}
        self.assertIn(self.member.id, ids)
        self.assertNotIn(self.other_member.id, ids)
        r = self.client_for(self.owner).get(f"/api/v1/gym/members/{self.other_member.id}/")
        self.assertEqual(r.status_code, 404)

    def test_header_required_when_user_has_two_gyms(self):
        GymMember.objects.create(gym=self.other_gym, user=self.member.user, role="member")
        c = self.client_for(self.member, gym_header=False)
        self.assertEqual(c.get("/api/v1/gym/home/").status_code, 403)
        c.credentials(HTTP_X_GYM_ID=str(self.other_gym.id))
        self.assertEqual(c.get("/api/v1/gym/home/").status_code, 200)

    def test_anonymous_gets_401(self):
        from rest_framework.test import APIClient

        self.assertEqual(APIClient().get("/api/v1/gym/members/").status_code, 401)


class RoleTests(GymTestCase):
    def test_member_cannot_see_people_or_dashboard(self):
        c = self.client_for(self.member)
        self.assertEqual(c.get("/api/v1/gym/members/").status_code, 403)
        self.assertEqual(c.get("/api/v1/gym/dashboard/").status_code, 403)

    def test_trainer_sees_dashboard_without_money(self):
        r = self.client_for(self.trainer).get("/api/v1/gym/dashboard/")
        self.assertEqual(r.status_code, 200)
        self.assertNotIn("revenue", r.json())
        self.assertEqual(self.client_for(self.trainer).post("/api/v1/gym/members/", {"first_name": "X"}).status_code, 403)

    def test_owner_dashboard_has_revenue(self):
        sub = self.give_membership(self.member)
        Payment.objects.create(gym=self.gym, member=self.member, subscription=sub, amount=30)
        r = self.client_for(self.owner).get("/api/v1/gym/dashboard/")
        self.assertEqual(r.json()["revenue"]["this_month"], 30.0)
        self.assertEqual(r.json()["members"]["by_status"]["active"], 1)

    def test_only_owner_can_promote_to_admin(self):
        r = self.client_for(self.admin).patch(f"/api/v1/gym/members/{self.trainer.id}/", {"role": "admin"}, format="json")
        self.assertEqual(r.status_code, 400)
        r = self.client_for(self.owner).patch(f"/api/v1/gym/members/{self.trainer.id}/", {"role": "admin"}, format="json")
        self.assertEqual(r.status_code, 200, r.content)

    def test_gym_needs_one_owner(self):
        r = self.client_for(self.owner).patch(f"/api/v1/gym/members/{self.owner.id}/", {"role": "member"}, format="json")
        self.assertEqual(r.status_code, 400)

    def test_settings_read_for_all_write_for_managers(self):
        self.assertEqual(self.client_for(self.member).get("/api/v1/gym/settings/").status_code, 200)
        self.assertEqual(self.client_for(self.member).patch("/api/v1/gym/settings/", {"name": "X"}).status_code, 403)
        r = self.client_for(self.admin).patch("/api/v1/gym/settings/", {"brand_color": "#22C55E"}, format="json")
        self.assertEqual(r.json()["brand_color"], "#22C55E")
        r = self.client_for(self.admin).patch("/api/v1/gym/settings/", {"brand_color": "verde"}, format="json")
        self.assertEqual(r.status_code, 400)


class MemberManagementTests(GymTestCase):
    def test_create_member_without_email(self):
        r = self.client_for(self.admin).post("/api/v1/gym/members/", {
            "first_name": "Pedro", "last_name": "Sin Correo", "phone": "0990000000",
        }, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(r.json()["user"]["email"], "")
        self.assertFalse(r.json()["user"]["has_login"])
        self.assertIsNone(r.json()["invitation"])
        self.assertTrue(r.json()["code"].isdigit())

    def test_status_filter(self):
        expired = self.add_person("vencido@test.com", "Ve", "Ncido", "member")
        self.give_membership(expired, days_ago=60)
        expiring = self.add_person("pronto@test.com", "Pro", "Nto", "member")
        self.give_membership(expiring, days_ago=26)
        self.give_membership(self.member)
        c = self.client_for(self.owner)

        def names(status):
            return {m["id"] for m in c.get(f"/api/v1/gym/members/?status={status}").json()["results"]}

        self.assertEqual(names("expired"), {expired.id})
        self.assertEqual(names("expiring"), {expiring.id})
        self.assertEqual(names("active"), {self.member.id})
        self.assertEqual(names("current"), {self.member.id, expiring.id})

    def test_deactivate_and_export(self):
        c = self.client_for(self.owner)
        self.assertEqual(c.delete(f"/api/v1/gym/members/{self.member.id}/").status_code, 204)
        self.member.refresh_from_db()
        self.assertFalse(self.member.is_active)
        r = c.get("/api/v1/gym/members/export/?is_active=all")
        self.assertEqual(r.status_code, 200)
        self.assertIn("Sara", r.content.decode("utf-8"))

    def test_member_home(self):
        self.give_membership(self.member, days_ago=3)
        r = self.client_for(self.member).get("/api/v1/gym/home/")
        self.assertEqual(r.status_code, 200)
        body = r.json()
        self.assertEqual(len(body["week"]["days"]), 7)
        self.assertEqual(body["subscription"]["days_left"], 26)
        self.assertEqual(body["streak"]["weeks"], 0)

    def test_member_updates_own_profile_only_allowed_fields(self):
        c = self.client_for(self.member)
        r = c.patch("/api/v1/gym/me/", {"weight_goal_kg": "70.5", "role": "owner", "notes": "x"}, format="json")
        self.assertEqual(r.status_code, 200, r.content)
        self.member.refresh_from_db()
        self.assertEqual(str(self.member.weight_goal_kg), "70.5")
        self.assertEqual(self.member.role, "member")

    def test_new_gym_for_existing_user(self):
        r = self.client_for(self.owner).post("/api/v1/gym/new/", {"name": "Sede Norte"}, format="json")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.json()["role"], "owner")
        self.assertEqual(self.owner_user.gym_memberships.count(), 2)
