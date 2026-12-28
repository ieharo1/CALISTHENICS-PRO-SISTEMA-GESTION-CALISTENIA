"""Prospectos, lista de espera, retención e importación de socios."""

from datetime import time, timedelta

from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone

from apps.attendance.models import CheckIn
from apps.classes.models import ClassBooking, GymClass, WaitlistEntry
from apps.core.testing import GymTestCase
from apps.crm.models import Lead, MemberNudge
from apps.gyms.models import Branch, GymMember
from apps.memberships.models import Payment, Subscription
from apps.notifications.models import Notification


def next_weekday(wd):
    today = timezone.localdate()
    return today + timedelta(days=(wd - today.weekday()) % 7 or 7)


class LeadTests(GymTestCase):
    def setUp(self):
        super().setUp()
        self.c = self.client_for(self.owner)

    def test_lead_funnel_activity_and_conversion(self):
        self.assertEqual(self.c.post("/api/v1/leads/", {"first_name": "Lucía"}, format="json").status_code, 400)
        r = self.c.post("/api/v1/leads/", {"first_name": "Lucía", "last_name": "Mora", "phone": "0991112233",
                                           "source": "instagram", "goal": "Hacer dominadas", "interest_id": self.plan.id}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        lead = r.json()
        self.assertEqual((lead["status"], lead["assigned_to_name"]), ("new", "Olga Dueña"))
        r = self.c.post(f"/api/v1/leads/{lead['id']}/activity/", {"kind": "whatsapp", "text": "Le mandé horarios",
                                                                   "next_follow_up": str(timezone.localdate())}, format="json")
        self.assertEqual(r.json()["status"], "contacted")
        klass = GymClass.objects.create(gym=self.gym, name="Funcional", weekday=1, start_time=time(19), capacity=10)
        bad = self.c.patch(f"/api/v1/leads/{lead['id']}/", {"trial_class_id": klass.id, "trial_date": str(next_weekday(2)), "status": "trial"}, format="json")
        self.assertEqual(bad.status_code, 400)
        ok = self.c.patch(f"/api/v1/leads/{lead['id']}/", {"trial_class_id": klass.id, "trial_date": str(next_weekday(1)), "status": "trial"}, format="json")
        self.assertEqual(ok.json()["trial_class_name"], "Funcional · 19:00")
        self.assertEqual(self.c.patch(f"/api/v1/leads/{lead['id']}/", {"status": "lost"}, format="json").status_code, 400)
        conv = self.c.post(f"/api/v1/leads/{lead['id']}/convert/")
        self.assertEqual(conv.status_code, 200, conv.content)
        member = GymMember.objects.get(pk=conv.json()["member_id"])
        self.assertEqual((member.user.first_name, member.user.phone, member.goals), ("Lucía", "0991112233", "Hacer dominadas"))
        self.assertEqual(Lead.objects.get().status, "won")
        self.assertEqual(self.c.post(f"/api/v1/leads/{lead['id']}/convert/").status_code, 400)
        s = self.c.get("/api/v1/leads/summary/").json()
        self.assertEqual((s["won_30d"], s["conversion"]), (1, 100))
        kinds = [a["kind"] for a in self.c.get(f"/api/v1/leads/{lead['id']}/activities/").json()]
        self.assertEqual(kinds.count("status"), 3)

    def test_members_and_trainers_permissions(self):
        self.assertEqual(self.client_for(self.member).get("/api/v1/leads/").status_code, 403)
        self.assertEqual(self.client_for(self.trainer).get("/api/v1/leads/").status_code, 403)
        rec = self.add_person("rec@test.com", "Rita", "Recepción", "reception")
        self.assertEqual(self.client_for(rec).get("/api/v1/leads/").status_code, 200)

    def test_public_trial_request_creates_lead_and_notifies_staff(self):
        from rest_framework.test import APIClient

        anon = APIClient()
        info = anon.get(f"/api/v1/public/gyms/{self.gym.slug}/").json()
        self.assertEqual(info["name"], "Gym Test")
        r = anon.post(f"/api/v1/public/gyms/{self.gym.slug}/", {"first_name": "Pablo", "phone": "0987654321"}, format="json")
        self.assertEqual(r.status_code, 201)
        lead = Lead.objects.get()
        self.assertEqual((lead.source, lead.status), ("web", "new"))
        self.assertTrue(Notification.objects.filter(recipient=self.owner, title__startswith="Nuevo prospecto").exists())
        self.assertFalse(Notification.objects.filter(recipient=self.member).exists())
        anon.post(f"/api/v1/public/gyms/{self.gym.slug}/", {"first_name": "Pablo", "phone": "0987654321"}, format="json")
        anon.post(f"/api/v1/public/gyms/{self.gym.slug}/", {"first_name": "Bot", "phone": "1", "website": "spam"}, format="json")
        self.assertEqual(Lead.objects.count(), 1)


class WaitlistTests(GymTestCase):
    def test_join_full_class_and_get_promoted_when_someone_cancels(self):
        klass = GymClass.objects.create(gym=self.gym, name="Calistenia", weekday=3, start_time=time(18), capacity=1)
        day = str(next_weekday(3))
        first = self.add_person("uno@test.com", "Uno", "Socio", "member")
        c1, c2 = self.client_for(first), self.client_for(self.member)
        b = c1.post("/api/v1/bookings/", {"class_id": klass.id, "date": day}, format="json").json()
        full = c2.post("/api/v1/bookings/", {"class_id": klass.id, "date": day}, format="json")
        self.assertEqual(full.status_code, 400)
        w = c2.post("/api/v1/waitlist/", {"class_id": klass.id, "date": day}, format="json")
        self.assertEqual((w.status_code, w.json()["position"]), (201, 1))
        self.assertEqual(c1.post("/api/v1/waitlist/", {"class_id": klass.id, "date": day}, format="json").status_code, 400)
        week = c2.get(f"/api/v1/classes/week/?start={day}").json()
        item = next(i for d in week["days"] for i in d["classes"] if i["id"] == klass.id)
        self.assertEqual((item["waiting"], item["my_waitlist"]["position"]), (1, 1))
        c1.delete(f"/api/v1/bookings/{b['id']}/")
        self.assertEqual(ClassBooking.objects.get(member=self.member).status, "booked")
        self.assertEqual(WaitlistEntry.objects.get(member=self.member).status, "promoted")
        n = Notification.objects.get(recipient=self.member)
        self.assertIn("Entraste a Calistenia", n.title)

    def test_leave_waitlist(self):
        klass = GymClass.objects.create(gym=self.gym, name="Movilidad", weekday=4, start_time=time(7), capacity=0)
        c = self.client_for(self.member)
        w = c.post("/api/v1/waitlist/", {"class_id": klass.id, "date": str(next_weekday(4))}, format="json").json()
        self.assertEqual(c.get("/api/v1/waitlist/").json()[0]["id"], w["id"])
        self.assertEqual(c.delete(f"/api/v1/waitlist/{w['id']}/").status_code, 204)
        self.assertEqual(c.get("/api/v1/waitlist/").json(), [])


class RetentionTests(GymTestCase):
    def test_at_risk_expiring_lost_metrics_and_nudge(self):
        today = timezone.localdate()
        self.give_membership(self.member, days_ago=20)  # mensual, sin visitas desde hace 20 días -> en riesgo
        CheckIn.objects.create(gym=self.gym, member=self.member, source="desk")
        CheckIn.objects.filter(member=self.member).update(checked_in_at=timezone.now() - timedelta(days=18))
        soon = self.add_person("pronto@test.com", "Pedro", "Pronto", "member")
        self.give_membership(soon, days_ago=25)  # vence en 5 días
        CheckIn.objects.create(gym=self.gym, member=soon, source="desk")
        gone = self.add_person("ido@test.com", "Iván", "Ido", "member")
        self.give_membership(gone, days_ago=40)  # venció hace 10 días
        r = self.client_for(self.owner).get("/api/v1/retention/").json()
        self.assertEqual([x["name"] for x in r["at_risk"]], ["Sara Socia"])
        self.assertEqual(r["at_risk"][0]["days_away"], 18)
        self.assertIn("Pedro Pronto", [x["name"] for x in r["expiring"]])
        self.assertEqual([x["name"] for x in r["lost"]], ["Iván Ido"])
        m = r["metrics"]
        self.assertEqual((m["active"], m["churn_30d"]), (2, 1))
        self.assertEqual(m["churn_rate"], round(100 / 3, 1))
        self.assertIn("mrr", m)
        self.assertEqual(r["expiring"][0]["end_date"], str(today + timedelta(days=4)))
        rec = self.add_person("rec@test.com", "Rita", "Recepción", "reception")
        self.assertNotIn("mrr", self.client_for(rec).get("/api/v1/retention/").json()["metrics"])
        sent = self.client_for(self.owner).post("/api/v1/retention/nudge/", {"member_ids": [self.member.id], "kind": "miss_you"}, format="json")
        self.assertEqual(sent.json(), {"sent": 1})
        n = Notification.objects.get(recipient=self.member)
        self.assertIn("18 días", n.body)
        self.assertEqual(MemberNudge.objects.count(), 1)
        again = self.client_for(self.owner).get("/api/v1/retention/").json()
        self.assertEqual(again["at_risk"][0]["last_nudge"]["kind"], "Te extrañamos")
        self.assertEqual(self.client_for(self.member).get("/api/v1/retention/").status_code, 403)


class ImportTests(GymTestCase):
    CSV = (
        "Nombre;Apellido;Correo;Teléfono;Cédula;Nacimiento;Sede;Plan;Inicio;Pagado\n"
        "Andrea;Salazar;andrea@x.com;099 123 4567;1713175071;14/02/1995;{sede};Mensual;01/12/2026;sí\n"
        "Bruno;;socio@test.com;;;;;;;\n"
        "Carla Pérez;;;0981111111;;31/02/1990;;Mensual;;\n"
        "Diego;Ruiz;;0982222222;;;;;;\n"
    )

    def upload(self, text, name="socios.csv"):
        return SimpleUploadedFile(name, text.encode("utf-8"), content_type="text/csv")

    def test_preview_then_import_valid_rows(self):
        sede = Branch.objects.get(gym=self.gym, is_main=True).name
        c = self.client_for(self.owner)
        r = c.post("/api/v1/members-import/", {"file": self.upload(self.CSV.format(sede=sede))}, format="multipart")
        self.assertEqual(r.status_code, 200, r.content)
        p = r.json()
        self.assertEqual((p["total"], p["valid"], p["invalid"]), (4, 2, 2))
        rows = {x["row"]: x for x in p["rows"]}
        self.assertIn("Ya hay un socio con ese correo.", rows[3]["errors"])
        self.assertEqual(rows[4]["name"], "Carla Pérez")
        self.assertEqual(len(rows[4]["errors"]), 2)  # fecha inválida + plan sin inicio
        self.assertEqual(GymMember.objects.filter(gym=self.gym).count(), 4)
        blocked = c.post("/api/v1/members-import/", {"file": self.upload(self.CSV.format(sede=sede)), "commit": "1"}, format="multipart")
        self.assertEqual(blocked.status_code, 400)
        done = c.post("/api/v1/members-import/", {"file": self.upload(self.CSV.format(sede=sede)), "commit": "1", "skip_invalid": "1"},
                      format="multipart")
        self.assertEqual((done.status_code, done.json()["created"]), (201, 2))
        andrea = GymMember.objects.get(user__email="andrea@x.com")
        self.assertEqual((andrea.user.phone, andrea.id_number), ("0991234567", "1713175071"))
        sub = Subscription.objects.get(member=andrea)
        self.assertEqual(str(sub.start_date), "2026-12-01")
        self.assertEqual(Payment.objects.get(member=andrea).amount, self.plan.price)
        diego = GymMember.objects.get(user__first_name="Diego")
        self.assertTrue(diego.user.email.endswith("@sin-correo.local"))

    def test_xlsx_and_bad_files(self):
        import io

        from openpyxl import Workbook

        wb = Workbook()
        ws = wb.active
        ws.append(["nombre", "cedula", "telefono"])
        ws.append(["Elena Vega", 913175071, 991234567])
        buf = io.BytesIO()
        wb.save(buf)
        c = self.client_for(self.owner)
        r = c.post("/api/v1/members-import/", {"file": SimpleUploadedFile("s.xlsx", buf.getvalue())}, format="multipart").json()
        self.assertEqual(r["rows"][0]["id_number"], "0913175071")
        self.assertEqual(r["rows"][0]["name"], "Elena Vega")
        bad = c.post("/api/v1/members-import/", {"file": SimpleUploadedFile("s.pdf", b"x")}, format="multipart")
        self.assertEqual(bad.status_code, 400)
        nohead = c.post("/api/v1/members-import/", {"file": self.upload("a,b\n1,2\n")}, format="multipart")
        self.assertIn("nombre", nohead.json()["message"])
        self.assertEqual(self.client_for(self.trainer).post("/api/v1/members-import/", {}, format="multipart").status_code, 403)
        tpl = c.get("/api/v1/members-import/template/")
        self.assertIn("nombre,apellido,correo", tpl.content.decode("utf-8-sig"))

    def test_kiosk_checkin_by_cedula(self):
        self.member.id_number = "1713175071"
        self.member.save()
        self.give_membership(self.member)
        r = self.client_for(self.owner).post("/api/v1/checkins/", {"code": "1713175071"}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(r.json()["member"]["name"], "Sara Socia")
