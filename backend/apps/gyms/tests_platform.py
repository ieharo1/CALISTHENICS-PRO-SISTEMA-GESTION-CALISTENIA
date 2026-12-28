"""Sedes, permisos por rol, pase QR, historial de cambios, avisos y reportes."""

from datetime import timedelta

from django.utils import timezone

from apps.attendance.models import CheckIn
from apps.core.models import AuditLog
from apps.core.testing import GymTestCase
from apps.gyms.insights import make_pass_token
from apps.gyms.models import Branch
from apps.memberships.models import Payment


class BranchTests(GymTestCase):
    def setUp(self):
        super().setUp()
        self.main = Branch.objects.get(gym=self.gym, is_main=True)
        self.north = Branch.objects.create(gym=self.gym, name="Norte")

    def test_new_gym_has_main_branch_and_branches_crud(self):
        c = self.client_for(self.owner)
        r = c.get("/api/v1/gym/branches/")
        self.assertEqual({b["name"] for b in r.json()}, {"Sede principal", "Norte"})
        r = c.post("/api/v1/gym/branches/", {"name": "Sur", "is_main": True}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.main.refresh_from_db()
        self.assertFalse(self.main.is_main)
        self.assertEqual(c.post("/api/v1/gym/branches/", {"name": "sur"}, format="json").status_code, 400)
        self.assertEqual(self.client_for(self.trainer).post("/api/v1/gym/branches/", {"name": "X"}, format="json").status_code, 403)
        self.assertTrue(AuditLog.objects.filter(gym=self.gym, action="branch.create").exists())

    def test_staff_limited_to_their_branch(self):
        reception = self.add_person("recep@test.com", "Rita", "Recep", "reception")
        reception.branches.set([self.north])
        c = self.client_for(reception)
        self.member.home_branch = self.main
        self.member.save()
        other = self.add_person("norte@test.com", "Nico", "Norte", "member")
        other.home_branch = self.north
        other.save()
        names = [m["user"]["first_name"] for m in c.get("/api/v1/gym/members/").json()["results"]]
        self.assertIn("Nico", names)
        self.assertNotIn("Sara", names)
        self.assertEqual(c.get("/api/v1/gym/members/", HTTP_X_BRANCH_ID=str(self.main.id)).status_code, 403)
        from apps.users.serializers import memberships_payload

        self.assertEqual([b["name"] for b in memberships_payload(reception.user)[0]["branches"]], ["Norte"])

    def test_plan_valid_only_in_some_branches(self):
        self.plan.branches.set([self.north])
        self.give_membership(self.member)
        c = self.client_for(self.owner)
        r = c.post("/api/v1/checkins/", {"member_id": self.member.id}, format="json", HTTP_X_BRANCH_ID=str(self.main.id))
        self.assertEqual(r.status_code, 409)
        self.assertEqual(r.json()["reason"], "wrong_branch")
        r = c.post("/api/v1/checkins/", {"member_id": self.member.id}, format="json", HTTP_X_BRANCH_ID=str(self.north.id))
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(CheckIn.objects.get(pk=r.json()["id"]).branch, self.north)

    def test_dashboard_by_branch(self):
        self.member.home_branch = self.north
        self.member.save()
        self.give_membership(self.member)
        CheckIn.objects.create(gym=self.gym, member=self.member, branch=self.north)
        c = self.client_for(self.owner)
        all_data = c.get("/api/v1/gym/dashboard/").json()
        self.assertEqual(len(all_data["branches"]), 2)
        north = c.get("/api/v1/gym/dashboard/", HTTP_X_BRANCH_ID=str(self.north.id)).json()
        self.assertEqual(north["checkins"]["today"], 1)
        main = c.get("/api/v1/gym/dashboard/", HTTP_X_BRANCH_ID=str(self.main.id)).json()
        self.assertEqual(main["checkins"]["today"], 0)


class PermissionTests(GymTestCase):
    def test_session_lists_permissions(self):
        from apps.users.serializers import memberships_payload

        perms = memberships_payload(self.trainer.user)[0]["permissions"]
        self.assertIn("routines.manage", perms)
        self.assertNotIn("revenue.view", perms)

    def test_reception_role_defaults(self):
        reception = self.add_person("recep@test.com", "Rita", "Recep", "reception")
        c = self.client_for(reception)
        r = c.post("/api/v1/gym/members/", {"first_name": "Nuevo", "role": "member"}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(c.post("/api/v1/gym/members/", {"first_name": "Coach", "role": "trainer"}, format="json").status_code, 403)
        self.assertEqual(c.patch("/api/v1/gym/settings/", {"name": "X"}, format="json").status_code, 403)
        self.assertNotIn("revenue", c.get("/api/v1/gym/dashboard/").json())

    def test_owner_edits_matrix_and_it_applies(self):
        c = self.client_for(self.owner)
        r = c.put("/api/v1/gym/permissions/", {"roles": {"trainer": ["members.view", "revenue.view", "reports.view", "nope"]}}, format="json")
        self.assertEqual(r.status_code, 200, r.content)
        trainer = next(x for x in r.json()["roles"] if x["role"] == "trainer")
        self.assertEqual(trainer["permissions"], ["members.view", "reports.view", "revenue.view"])
        self.assertIn("revenue", self.client_for(self.trainer).get("/api/v1/gym/dashboard/").json())
        self.assertEqual(self.client_for(self.admin).put("/api/v1/gym/permissions/", {"roles": {}}, format="json").status_code, 403)
        self.assertTrue(AuditLog.objects.filter(action="permissions.update").exists())
        c.delete("/api/v1/gym/permissions/")
        self.assertNotIn("revenue", self.client_for(self.trainer).get("/api/v1/gym/dashboard/").json())


class PassAndAuditTests(GymTestCase):
    def test_qr_pass_check_in(self):
        self.give_membership(self.member)
        token = self.client_for(self.member).get("/api/v1/gym/me/pass/").json()["token"]
        r = self.client_for(self.admin).post("/api/v1/checkins/", {"qr": token}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(r.json()["source"], "qr")
        bad = self.client_for(self.admin).post("/api/v1/checkins/", {"qr": token + "x"}, format="json")
        self.assertEqual(bad.status_code, 400)
        self.assertEqual(self.client_for(self.member).post("/api/v1/checkins/", {"qr": make_pass_token(self.admin)}, format="json").json()["member"]["id"], self.member.id)

    def test_forced_check_in_is_audited_and_listed(self):
        r = self.client_for(self.owner).post("/api/v1/checkins/", {"member_id": self.member.id, "force": True}, format="json")
        self.assertEqual(r.status_code, 201)
        self.assertTrue(r.json()["forced"])
        logs = self.client_for(self.owner).get("/api/v1/gym/audit/").json()["results"]
        self.assertTrue(any(l["action"] == "checkin.force" for l in logs))
        self.assertEqual(self.client_for(self.trainer).get("/api/v1/gym/audit/").status_code, 403)

    def test_member_changes_are_audited_with_diff(self):
        c = self.client_for(self.owner)
        c.patch(f"/api/v1/gym/members/{self.member.id}/", {"goals": "Correr 10 km"}, format="json")
        log = AuditLog.objects.filter(action="member.update").latest("id")
        self.assertEqual(log.changes["goals"][1], "Correr 10 km")


class AlertsAndReportsTests(GymTestCase):
    def test_staff_and_member_alerts(self):
        self.give_membership(self.member, days_ago=self.plan.duration_days - 3)
        staff = self.client_for(self.owner).get("/api/v1/gym/alerts/").json()
        self.assertTrue(any(a["kind"] == "expiring" for a in staff["results"]))
        mine = self.client_for(self.member).get("/api/v1/gym/alerts/").json()
        self.assertEqual(mine["results"][0]["kind"], "membership")

    def test_reports_and_exports(self):
        sub = self.give_membership(self.member)
        Payment.objects.create(gym=self.gym, member=self.member, subscription=sub, amount=30, method="cash")
        CheckIn.objects.create(gym=self.gym, member=self.member)
        c = self.client_for(self.owner)
        today = timezone.localdate()
        r = c.get(f"/api/v1/gym/reports/?from={today - timedelta(days=6)}&to={today}").json()
        self.assertEqual(r["revenue"]["total"], 30.0)
        self.assertEqual(r["attendance"]["total"], 1)
        self.assertEqual(len(r["attendance"]["series"]), 7)
        csv = c.get(f"/api/v1/gym/reports/export/?kind=payments&from={today}&to={today}")
        self.assertIn("Sara", csv.content.decode("utf-8-sig"))
        self.assertEqual(self.client_for(self.trainer).get("/api/v1/gym/reports/export/?kind=payments").status_code, 403)
        self.assertNotIn("revenue", self.client_for(self.trainer).get("/api/v1/gym/reports/").json())
