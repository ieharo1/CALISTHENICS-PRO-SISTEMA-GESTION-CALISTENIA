from datetime import timedelta

from django.utils import timezone

from apps.core.testing import GymTestCase
from apps.memberships.models import Payment, Plan, Subscription


class PlanTests(GymTestCase):
    def test_member_reads_active_plans_only(self):
        Plan.objects.filter(gym=self.gym, name="Anual").update(is_active=False)
        names = {p["name"] for p in self.client_for(self.member).get("/api/v1/plans/").json()}
        self.assertNotIn("Anual", names)
        self.assertEqual(self.client_for(self.member).post("/api/v1/plans/", {}).status_code, 403)

    def test_delete_plan_with_sales_only_retires_it(self):
        self.give_membership(self.member)
        r = self.client_for(self.owner).delete(f"/api/v1/plans/{self.plan.id}/")
        self.assertEqual(r.status_code, 200)
        self.plan.refresh_from_db()
        self.assertFalse(self.plan.is_active)

    def test_duplicate_plan_name(self):
        r = self.client_for(self.owner).post("/api/v1/plans/", {"name": "mensual", "price": "10", "duration_days": 30}, format="json")
        self.assertEqual(r.status_code, 400)


class SubscriptionTests(GymTestCase):
    def test_sell_with_full_payment(self):
        r = self.client_for(self.admin).post("/api/v1/subscriptions/", {
            "member_id": self.member.id, "plan_id": self.plan.id, "payment": {"amount": "30.00", "method": "transfer"},
        }, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        body = r.json()
        self.assertEqual(body["payment_status"], "paid")
        self.assertEqual(body["start_date"], timezone.localdate().isoformat())
        self.assertEqual(body["end_date"], (timezone.localdate() + timedelta(days=29)).isoformat())

    def test_partial_payment_and_discount(self):
        r = self.client_for(self.admin).post("/api/v1/subscriptions/", {
            "member_id": self.member.id, "plan_id": self.plan.id, "discount": "5.00", "payment": {"amount": "10"},
        }, format="json")
        self.assertEqual(r.json()["payment_status"], "partial")
        self.assertEqual(r.json()["balance"], "15.00")

    def test_renewal_starts_after_current_membership(self):
        current = self.give_membership(self.member, days_ago=10)
        r = self.client_for(self.admin).post("/api/v1/subscriptions/", {"member_id": self.member.id, "plan_id": self.plan.id}, format="json")
        self.assertEqual(r.json()["start_date"], (current.end_date + timedelta(days=1)).isoformat())

    def test_freeze_and_unfreeze_extends_end(self):
        sub = self.give_membership(self.member)
        c = self.client_for(self.owner)
        c.post(f"/api/v1/subscriptions/{sub.id}/freeze/")
        Subscription.objects.filter(pk=sub.pk).update(frozen_on=timezone.localdate() - timedelta(days=7))
        r = c.post(f"/api/v1/subscriptions/{sub.id}/unfreeze/")
        self.assertEqual(r.json()["end_date"], (sub.end_date + timedelta(days=7)).isoformat())

    def test_member_only_sees_own_subscriptions_and_payments(self):
        other = self.add_person("otra@test.com", "O", "T", "member")
        s1 = self.give_membership(self.member)
        s2 = self.give_membership(other)
        Payment.objects.create(gym=self.gym, member=other, subscription=s2, amount=30)
        c = self.client_for(self.member)
        ids = [s["id"] for s in c.get("/api/v1/subscriptions/").json()["results"]]
        self.assertEqual(ids, [s1.id])
        self.assertEqual(c.get("/api/v1/payments/").json()["count"], 0)

    def test_trainer_cannot_see_payments(self):
        sub = self.give_membership(self.member)
        Payment.objects.create(gym=self.gym, member=self.member, subscription=sub, amount=30)
        self.assertEqual(self.client_for(self.trainer).get("/api/v1/payments/").json()["count"], 0)
        self.assertEqual(self.client_for(self.owner).get("/api/v1/payments/summary/").json()["total"], 30.0)
