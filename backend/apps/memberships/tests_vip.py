from apps.core.testing import GymTestCase
from apps.memberships.models import GuestPass


class VipTests(GymTestCase):
    def test_vip_summary_and_guest_passes(self):
        c = self.client_for(self.member)
        r = c.get("/api/v1/vip/").json()
        self.assertFalse(r["is_vip"])
        self.assertEqual(c.post("/api/v1/vip/guest-passes/", {"guest_name": "Leo", "date": str(__import__("datetime").date.today())},
                                format="json").status_code, 403)
        self.plan.is_vip, self.plan.perks = True, "Toalla\nInvitado gratis"
        self.plan.save()
        self.give_membership(self.member)
        r = c.get("/api/v1/vip/").json()
        self.assertEqual((r["is_vip"], r["plan"]["perks"], r["guest_passes"]["allowance"]), (True, ["Toalla", "Invitado gratis"], 2))
        from django.utils import timezone

        today = str(timezone.localdate())
        codes = []
        for name in ("Leo", "Mia"):
            resp = c.post("/api/v1/vip/guest-passes/", {"guest_name": name, "date": today}, format="json")
            self.assertEqual(resp.status_code, 201, resp.content)
            codes.append(resp.json()["code"])
        self.assertEqual(c.post("/api/v1/vip/guest-passes/", {"guest_name": "Tres", "date": today}, format="json").status_code, 400)
        desk = self.client_for(self.admin)
        r = desk.post("/api/v1/guest-passes/redeem/", {"code": codes[0].lower()}, format="json")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual((r.json()["allowed"], r.json()["host"]), (True, "Sara Socia"))
        self.assertEqual(desk.post("/api/v1/guest-passes/redeem/", {"code": codes[0]}, format="json").json()["allowed"], False)
        self.assertEqual(self.client_for(self.member).post("/api/v1/guest-passes/redeem/", {"code": codes[1]}, format="json").status_code, 403)
        self.assertTrue(GuestPass.objects.get(code=codes[0]).used_at)
