"""Facturación electrónica en ambiente de pruebas (sin conexión con el SRI)."""

from datetime import date
from decimal import Decimal

from apps.core.testing import GymTestCase
from apps.gyms.models import Branch
from apps.invoicing import sri
from apps.invoicing.models import Invoice
from apps.memberships.models import Payment
from apps.store.models import Product
from apps.store.services import create_order

RUC = "1792334411001"


class SriRulesTests(GymTestCase):
    def test_identifications(self):
        self.assertTrue(sri.valid_cedula("1710034065"))
        self.assertFalse(sri.valid_cedula("1712345678"))
        self.assertTrue(sri.valid_ruc(RUC))
        self.assertTrue(sri.valid_ruc("1710034065001"))
        self.assertFalse(sri.valid_ruc("1792334412001"))

    def test_access_key_has_49_digits_and_check_digit(self):
        key = sri.build_access_key(date(2026, 12, 28), RUC, "1", "001", "001", 7, numeric_code="12345678")
        self.assertEqual(len(key), 49)
        self.assertTrue(key.startswith("28122026" + "01" + RUC + "1" + "001001" + "000000007" + "12345678" + "1"))
        self.assertEqual(str(sri.access_key_check_digit(key[:48])), key[-1])


class InvoiceFlowTests(GymTestCase):
    def setUp(self):
        super().setUp()
        self.branch = Branch.objects.get(gym=self.gym, is_main=True)
        self.c = self.client_for(self.owner)

    def configure(self):
        return self.c.put("/api/v1/invoices/settings/", {"enabled": True, "ruc": RUC, "legal_name": "GYM TEST S.A.",
                                                          "head_office_address": "Av. Amazonas N1-1"}, format="json")

    def test_settings_validation_and_test_environment_only(self):
        r = self.c.put("/api/v1/invoices/settings/", {"enabled": True, "ruc": "1234567890001"}, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("ruc", r.json()["details"])
        r = self.configure()
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual((r.json()["environment"], r.json()["problems"]), ("1", []))
        r = self.c.put("/api/v1/invoices/settings/", {"environment": "2"}, format="json")
        self.assertEqual(r.json()["environment"], "1")
        self.assertEqual(self.client_for(self.trainer).get("/api/v1/invoices/settings/").status_code, 403)

    def test_invoice_store_order_builds_signed_xml_and_simulated_authorization(self):
        self.configure()
        p = Product.objects.create(gym=self.gym, name="Proteína", price=Decimal("40"), track_stock=False)
        order = create_order(gym=self.gym, branch=self.branch, items=[(p, 1)], method="card", member=self.member)
        r = self.c.post("/api/v1/invoices/", {"order": order.id, "customer_id_type": "05", "customer_id": "1710034065",
                                              "customer_name": "Sara Socia", "customer_email": "sara@test.com"}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        inv = Invoice.objects.get(pk=r.json()["id"])
        self.assertEqual((inv.status, inv.number, inv.total, inv.payment_code), ("authorized", "001-001-000000001", Decimal("46.00"), "19"))
        self.assertIn("<claveAcceso>" + inv.access_key, inv.xml)
        self.assertIn("ds:Signature", inv.xml)
        self.assertIn("<ambiente>1</ambiente>", inv.xml)
        self.assertEqual(self.c.post("/api/v1/invoices/", {"order": order.id}, format="json").status_code, 400)
        xml = self.c.get(f"/api/v1/invoices/{inv.id}/xml/")
        self.assertEqual(xml["Content-Type"], "application/xml; charset=utf-8")
        mine = self.client_for(self.member).get("/api/v1/invoices/").json()["results"]
        self.assertEqual([i["number"] for i in mine], ["001-001-000000001"])

    def test_final_consumer_limit_and_bad_cedula(self):
        self.configure()
        p = Product.objects.create(gym=self.gym, name="Banco", price=Decimal("80"), track_stock=False)
        order = create_order(gym=self.gym, branch=self.branch, items=[(p, 1)], method="cash")
        r = self.c.post("/api/v1/invoices/", {"order": order.id, "customer_id_type": "07"}, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("$50", str(r.json()))
        r = self.c.post("/api/v1/invoices/", {"order": order.id, "customer_id_type": "05", "customer_id": "1712345678",
                                              "customer_name": "X"}, format="json")
        self.assertIn("cédula", str(r.json()))

    def test_invoice_membership_payment_and_void(self):
        self.configure()
        sub = self.give_membership(self.member)
        pay = Payment.objects.create(gym=self.gym, member=self.member, subscription=sub, amount=Decimal("34.50"), method="cash")
        r = self.c.post("/api/v1/invoices/", {"payment": pay.id, "customer_id_type": "07"}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual((r.json()["subtotal_taxed"], r.json()["tax"]), ("30.00", "4.50"))
        inv_id = r.json()["id"]
        self.assertEqual(self.c.post(f"/api/v1/invoices/{inv_id}/void/", {}, format="json").status_code, 400)
        self.assertEqual(self.c.post(f"/api/v1/invoices/{inv_id}/void/", {"reason": "Error en datos"}, format="json").json()["status"], "voided")
        self.assertEqual(self.c.post("/api/v1/invoices/", {"payment": pay.id}, format="json").status_code, 201)

    def test_cannot_invoice_without_settings(self):
        p = Product.objects.create(gym=self.gym, name="Agua", price=Decimal("1"), track_stock=False)
        order = create_order(gym=self.gym, branch=self.branch, items=[(p, 1)], method="cash")
        r = self.c.post("/api/v1/invoices/", {"order": order.id}, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("RUC", str(r.json()))
