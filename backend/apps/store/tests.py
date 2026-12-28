"""Tienda: productos, inventario por sede, ventas del mostrador y pedidos desde la app."""

from decimal import Decimal

from apps.core.models import AuditLog
from apps.core.testing import GymTestCase
from apps.gyms.models import Branch
from apps.store.models import Order, Product, StockLevel
from apps.store.services import move_stock


class StoreTests(GymTestCase):
    def setUp(self):
        super().setUp()
        self.main = Branch.objects.get(gym=self.gym, is_main=True)
        self.north = Branch.objects.create(gym=self.gym, name="Norte")
        self.whey = Product.objects.create(gym=self.gym, name="Proteína", price=Decimal("40.00"), tax_rate=Decimal("15"), min_stock=3)
        self.water = Product.objects.create(gym=self.gym, name="Agua", price=Decimal("1.00"), tax_rate=Decimal("0"), track_stock=False)
        move_stock(self.whey, self.main, 10, "purchase")

    def test_create_product_with_initial_stock_and_permissions(self):
        c = self.client_for(self.owner)
        r = c.post("/api/v1/store/products/", {"name": "Creatina", "price": "25.00", "category": "supplements", "initial_stock": 6},
                   format="json", HTTP_X_BRANCH_ID=str(self.north.id))
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(r.json()["stock"], 6)
        self.assertEqual(r.json()["price_with_tax"], "28.75")
        self.assertEqual(StockLevel.objects.get(product_id=r.json()["id"]).branch, self.north)
        self.assertEqual(c.post("/api/v1/store/products/", {"name": "creatina", "price": "1"}, format="json").status_code, 400)
        self.assertEqual(self.client_for(self.trainer).post("/api/v1/store/products/", {"name": "X", "price": "1"}, format="json").status_code, 403)
        member_view = self.client_for(self.member).get("/api/v1/store/products/").json()["results"][0]
        self.assertNotIn("cost", member_view)

    def test_desk_sale_discounts_stock_and_computes_tax(self):
        c = self.client_for(self.admin)
        r = c.post("/api/v1/store/orders/", {"items": [{"product": self.whey.id, "quantity": 2}, {"product": self.water.id, "quantity": 3}],
                                             "method": "cash"}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        o = r.json()
        self.assertEqual(o["status"], "paid")
        self.assertEqual((o["subtotal"], o["tax"], o["total"]), ("83.00", "12.00", "95.00"))
        self.assertEqual(o["customer_name"], "Consumidor final")
        self.assertEqual(self.whey.stock_in(self.main), 8)
        self.assertTrue(AuditLog.objects.filter(action="order.create").exists())
        r = c.post("/api/v1/store/orders/", {"items": [{"product": self.whey.id, "quantity": 20}], "method": "cash"}, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("Solo quedan 8", str(r.json()))
        r = c.post("/api/v1/store/orders/", {"items": [{"product": self.whey.id, "quantity": 1}]}, format="json")
        self.assertEqual(r.status_code, 400)

    def test_cancel_paid_sale_returns_stock_and_needs_reason(self):
        c = self.client_for(self.admin)
        oid = c.post("/api/v1/store/orders/", {"items": [{"product": self.whey.id, "quantity": 4}], "method": "card"}, format="json").json()["id"]
        self.assertEqual(c.post(f"/api/v1/store/orders/{oid}/cancel/", {}, format="json").status_code, 400)
        r = c.post(f"/api/v1/store/orders/{oid}/cancel/", {"reason": "Cliente se arrepintió"}, format="json")
        self.assertEqual(r.json()["status"], "cancelled")
        self.assertEqual(self.whey.stock_in(self.main), 10)

    def test_member_cart_creates_pending_order_with_vip_discount(self):
        vip = self.plan
        vip.is_vip = True
        vip.save()
        self.give_membership(self.member)
        self.member.home_branch = self.main
        self.member.save()
        c = self.client_for(self.member)
        q = c.post("/api/v1/store/orders/quote/", {"items": [{"product": self.whey.id, "quantity": 1}]}, format="json").json()
        self.assertEqual((q["discount"], q["total"], q["vip"]), ("4.00", "41.40", True))
        r = c.post("/api/v1/store/orders/", {"items": [{"product": self.whey.id, "quantity": 1}], "method": "cash"}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        o = r.json()
        self.assertEqual((o["status"], o["channel"], o["total"], o["discount_reason"]), ("pending", "app", "41.40", "Descuento VIP 10 %"))
        self.assertEqual(len(c.get("/api/v1/store/orders/").json()["results"]), 1)
        self.assertEqual(c.post(f"/api/v1/store/orders/{o['id']}/pay/", {"method": "cash"}, format="json").status_code, 403)
        desk = self.client_for(self.admin)
        r = desk.post(f"/api/v1/store/orders/{o['id']}/pay/", {"method": "transfer"}, format="json")
        self.assertEqual(r.json()["status"], "paid")
        self.assertEqual(c.post(f"/api/v1/store/orders/{o['id']}/cancel/", {}, format="json").status_code, 403)

    def test_vip_only_products_hidden_from_regular_members(self):
        Product.objects.create(gym=self.gym, name="Toalla VIP", price=Decimal("10"), vip_only=True)
        names = [p["name"] for p in self.client_for(self.member).get("/api/v1/store/products/").json()["results"]]
        self.assertNotIn("Toalla VIP", names)

    def test_restock_adjust_transfer_and_movements(self):
        c = self.client_for(self.owner)
        url = f"/api/v1/store/products/{self.whey.id}"
        self.assertEqual(c.post(f"{url}/restock/", {"branch_id": self.main.id, "quantity": 5, "unit_cost": "22"}, format="json").json()["stock"], 15)
        self.assertEqual(c.post(f"{url}/adjust/", {"branch_id": self.main.id, "quantity": 12}, format="json").status_code, 400)
        self.assertEqual(c.post(f"{url}/adjust/", {"branch_id": self.main.id, "quantity": 12, "reason": "Conteo"}, format="json").json()["stock"], 12)
        r = c.post(f"{url}/transfer/", {"branch_id": self.main.id, "to_branch_id": self.north.id, "quantity": 4}, format="json")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual((self.whey.stock_in(self.main), self.whey.stock_in(self.north)), (8, 4))
        kinds = [m["kind"] for m in c.get("/api/v1/store/products/movements/", {"product": self.whey.id}).json()["results"]]
        self.assertEqual(kinds[:3], ["transfer_in", "transfer_out", "adjust"])
        self.assertEqual(c.post(f"{url}/transfer/", {"branch_id": self.north.id, "to_branch_id": self.main.id, "quantity": 9}, format="json").status_code, 400)

    def test_low_stock_alert_and_summary(self):
        move_stock(self.whey, self.main, -8, "adjust")
        alerts = self.client_for(self.owner).get("/api/v1/gym/alerts/").json()
        self.assertIn("stock", [a["kind"] for a in alerts["results"]])
        s = self.client_for(self.admin).get("/api/v1/store/orders/summary/").json()
        self.assertEqual(s["low_stock"], 1)

    def test_delete_product_with_sales_deactivates_it(self):
        c = self.client_for(self.owner)
        c.post("/api/v1/store/orders/", {"items": [{"product": self.whey.id, "quantity": 1}], "method": "cash"}, format="json")
        r = c.delete(f"/api/v1/store/products/{self.whey.id}/")
        self.assertEqual(r.status_code, 200)
        self.whey.refresh_from_db()
        self.assertFalse(self.whey.is_active)
        self.assertEqual(c.delete(f"/api/v1/store/products/{self.water.id}/").status_code, 204)
        self.assertEqual(Order.objects.count(), 1)
