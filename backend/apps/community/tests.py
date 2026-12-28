"""Novedades, promociones, eventos, auspiciantes, calificaciones y notificaciones."""

from datetime import timedelta
from decimal import Decimal

from django.core import mail
from django.utils import timezone

from apps.classes.models import ClassBooking, GymClass
from apps.community.models import Post
from apps.core.testing import GymTestCase
from apps.gyms.models import Branch
from apps.notifications.models import EmailLog, Notification
from apps.store.models import Product
from apps.store.services import create_order


class CommunityTests(GymTestCase):
    def setUp(self):
        super().setUp()
        self.c = self.client_for(self.owner)
        self.main = Branch.objects.get(gym=self.gym, is_main=True)

    def test_publish_news_notifies_members_by_app_and_test_email(self):
        r = self.c.post("/api/v1/posts/", {"kind": "news", "title": "Nuevo horario", "body": "Abrimos a las 5:30."}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        n = Notification.objects.get(recipient=self.member)
        self.assertEqual((n.title, n.emailed), ("Novedad: Nuevo horario", True))
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn("Abrimos a las 5:30.", mail.outbox[0].body)
        self.assertEqual(EmailLog.objects.get(gym=self.gym).to, "socio@test.com")
        self.assertFalse(Notification.objects.filter(recipient=self.trainer).exists())
        feed = self.client_for(self.member).get("/api/v1/posts/").json()["results"]
        self.assertEqual(feed[0]["title"], "Nuevo horario")

    def test_member_can_turn_off_emails(self):
        c = self.client_for(self.member)
        self.assertEqual(c.put("/api/v1/notifications/preferences/", {"email_notifications": False}, format="json").json()["email_notifications"], False)
        self.c.post("/api/v1/posts/", {"kind": "news", "title": "Hola", "body": "Texto"}, format="json")
        self.assertEqual(len(mail.outbox), 0)
        r = c.get("/api/v1/notifications/").json()
        self.assertEqual(r["unread"], 1)
        c.post("/api/v1/notifications/read_all/")
        self.assertEqual(c.get("/api/v1/notifications/").json()["unread"], 0)

    def test_promo_and_event_validation_rsvp_capacity_and_permissions(self):
        self.assertEqual(self.c.post("/api/v1/posts/", {"kind": "promo", "title": "2x1", "body": "x"}, format="json").status_code, 400)
        self.assertEqual(self.c.post("/api/v1/posts/", {"kind": "event", "title": "Reto", "body": "x"}, format="json").status_code, 400)
        start = timezone.now() + timedelta(days=3)
        r = self.c.post("/api/v1/posts/", {"kind": "event", "title": "Reto de dominadas", "body": "Ven", "starts_at": start.isoformat(),
                                           "capacity": 1, "notify": False}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        pid = r.json()["id"]
        self.assertEqual(Notification.objects.count(), 0)
        c = self.client_for(self.member)
        self.assertEqual(c.post(f"/api/v1/posts/{pid}/rsvp/").json(), {"attending": True, "going": 1})
        other = self.add_person("otro@test.com", "Otro", "Socio", "member")
        self.assertEqual(self.client_for(other).post(f"/api/v1/posts/{pid}/rsvp/").status_code, 400)
        self.assertEqual(self.c.get(f"/api/v1/posts/{pid}/attendees/").json()[0]["name"], "Sara Socia")
        self.assertEqual(c.post("/api/v1/posts/", {"kind": "news", "title": "x", "body": "y"}, format="json").status_code, 403)
        self.assertEqual(c.post(f"/api/v1/posts/{pid}/like/").json()["liked"], True)
        self.assertEqual(self.client_for(self.trainer).post("/api/v1/posts/", {"kind": "news", "title": "Tip", "body": "Hidrátate"}, format="json").status_code, 201)

    def test_branch_and_vip_targeting(self):
        north = Branch.objects.create(gym=self.gym, name="Norte")
        self.member.home_branch = self.main
        self.member.save()
        self.c.post("/api/v1/posts/", {"kind": "news", "title": "Solo Norte", "body": "x", "branch_id": north.id}, format="json")
        self.c.post("/api/v1/posts/", {"kind": "news", "title": "Solo VIP", "body": "x", "vip_only": True}, format="json")
        self.assertEqual(Notification.objects.filter(recipient=self.member).count(), 0)
        self.assertEqual(self.client_for(self.member).get("/api/v1/posts/").json()["results"], [])
        self.assertEqual(Post.objects.count(), 2)

    def test_sponsors(self):
        r = self.c.post("/api/v1/sponsors/", {"name": "NutriMax", "benefit": "10 % en suplementos", "tier": "gold"}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(self.c.post("/api/v1/sponsors/", {"name": "nutrimax"}, format="json").status_code, 400)
        self.c.post("/api/v1/sponsors/", {"name": "Viejo", "ends_on": str(timezone.localdate() - timedelta(days=1))}, format="json")
        names = [s["name"] for s in self.client_for(self.member).get("/api/v1/sponsors/").json()["results"]]
        self.assertEqual(names, ["NutriMax"])


class RatingTests(GymTestCase):
    def setUp(self):
        super().setUp()
        self.cls = GymClass.objects.create(gym=self.gym, name="Funcional", weekday=0, start_time="07:00", trainer=self.trainer)
        self.c = self.client_for(self.member)

    def test_rate_class_only_after_attending_and_update(self):
        body = {"target": "class", "target_id": self.cls.id, "stars": 5, "comment": "Buenísima"}
        self.assertEqual(self.c.post("/api/v1/ratings/", body, format="json").status_code, 403)
        ClassBooking.objects.create(gym=self.gym, gym_class=self.cls, member=self.member, date=timezone.localdate() - timedelta(days=2), status="attended")
        self.assertEqual(self.c.post("/api/v1/ratings/", body, format="json").status_code, 201)
        self.assertEqual(self.c.post("/api/v1/ratings/", {**body, "stars": 4}, format="json").status_code, 200)
        self.assertEqual(self.c.get("/api/v1/ratings/mine/").json()[0]["stars"], 4)
        # al haber tomado su clase, puede calificar al entrenador
        self.assertEqual(self.c.post("/api/v1/ratings/", {"target": "trainer", "target_id": self.trainer.id, "stars": 5}, format="json").status_code, 201)
        s = self.client_for(self.owner).get("/api/v1/ratings/summary/").json()
        self.assertEqual((s["count"], s["classes"][0]["avg"], s["trainers"][0]["avg"]), (2, 4.0, 5.0))
        self.assertEqual(self.client_for(self.trainer).post("/api/v1/ratings/", body, format="json").status_code, 403)

    def test_rate_product_after_buying_and_moderation(self):
        p = Product.objects.create(gym=self.gym, name="Barra", price=Decimal("2"), track_stock=False)
        body = {"target": "product", "target_id": p.id, "stars": 2, "comment": "Muy dulce"}
        self.assertEqual(self.c.post("/api/v1/ratings/", body, format="json").status_code, 403)
        create_order(gym=self.gym, branch=self.gym.branches.first(), items=[(p, 1)], member=self.member, method="cash")
        rid = self.c.post("/api/v1/ratings/", body, format="json").json()["id"]
        prod = self.c.get(f"/api/v1/store/products/{p.id}/").json()
        self.assertEqual(prod["rating"], {"avg": 2.0, "count": 1})
        self.assertTrue(self.client_for(self.owner).post(f"/api/v1/ratings/{rid}/hide/").json()["is_hidden"])
        other = self.add_person("o@test.com", "O", "S", "member")
        self.assertEqual(self.client_for(other).get("/api/v1/ratings/", {"target": "product", "target_id": p.id}).json()["results"], [])


class TriggerTests(GymTestCase):
    def test_app_order_invoice_routine_and_reminders(self):
        branch = self.gym.branches.first()
        p = Product.objects.create(gym=self.gym, name="Agua", price=Decimal("1"), track_stock=False)
        with self.captureOnCommitCallbacks(execute=True):
            create_order(gym=self.gym, branch=branch, items=[(p, 1)], member=self.member, channel="app")
        self.assertTrue(Notification.objects.filter(recipient=self.owner, kind="staff").exists())
        self.assertTrue(Notification.objects.filter(recipient=self.member, kind="order").exists())
        self.give_membership(self.member, days_ago=27)
        self.member.birth_date = timezone.localdate().replace(year=1995)
        self.member.save()
        r = self.client_for(self.owner).post("/api/v1/notifications/reminders/").json()
        self.assertEqual((r["expiring"], r["birthday"]), (1, 1))
        self.assertEqual(self.client_for(self.owner).post("/api/v1/notifications/reminders/").json()["total"], 0)
        log = self.client_for(self.owner).get("/api/v1/notifications/emails/").json()
        self.assertEqual(log["mode"], "test")
        self.assertTrue(len(log["results"]) >= 3)
        self.assertEqual(self.client_for(self.member).get("/api/v1/notifications/emails/").status_code, 403)
