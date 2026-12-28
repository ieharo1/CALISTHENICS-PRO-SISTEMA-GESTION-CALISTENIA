"""Tienda del gimnasio: productos, inventario por sede y ventas.

No hay pasarela de pago. Una venta se cobra en recepción y se registra a mano
(efectivo, transferencia o tarjeta), igual que las membresías.
"""

from decimal import ROUND_HALF_UP, Decimal

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.db.models import Sum

from apps.core.models import TimeStampedModel

CENT = Decimal("0.01")


def money(value):
    return Decimal(value).quantize(CENT, rounding=ROUND_HALF_UP)


class Product(TimeStampedModel):
    class Category(models.TextChoices):
        SUPPLEMENTS = "supplements", "Suplementos"
        DRINKS = "drinks", "Bebidas"
        SNACKS = "snacks", "Snacks"
        APPAREL = "apparel", "Ropa"
        ACCESSORIES = "accessories", "Accesorios"
        SERVICES = "services", "Servicios"

    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="products")
    name = models.CharField("nombre", max_length=120)
    category = models.CharField("categoría", max_length=20, choices=Category.choices, default=Category.SUPPLEMENTS)
    brand = models.CharField("marca", max_length=60, blank=True)
    description = models.TextField("descripción", blank=True)
    sku = models.CharField("código", max_length=40, blank=True)
    price = models.DecimalField("precio de venta (sin IVA)", max_digits=10, decimal_places=2, validators=[MinValueValidator(0)])
    cost = models.DecimalField("costo", max_digits=10, decimal_places=2, default=Decimal("0"), validators=[MinValueValidator(0)])
    tax_rate = models.DecimalField("IVA %", max_digits=5, decimal_places=2, default=Decimal("15"),
                                   validators=[MinValueValidator(0), MaxValueValidator(100)])
    track_stock = models.BooleanField("controla inventario", default=True)
    min_stock = models.PositiveIntegerField("stock mínimo", default=5)
    color = models.CharField("color", max_length=7, default="#F97316")
    vip_only = models.BooleanField("solo socios VIP", default=False)
    is_active = models.BooleanField("a la venta", default=True)

    class Meta:
        verbose_name = "producto"
        ordering = ["category", "name"]
        constraints = [models.UniqueConstraint(fields=["gym", "name"], name="unique_product_name_per_gym")]

    def __str__(self):
        return self.name

    @property
    def price_with_tax(self):
        return money(self.price * (1 + self.tax_rate / 100))

    def stock_in(self, branch=None):
        qs = self.stock_levels.all()
        if branch is not None:
            qs = qs.filter(branch=branch)
        return qs.aggregate(t=Sum("quantity"))["t"] or 0


class StockLevel(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="stock_levels")
    branch = models.ForeignKey("gyms.Branch", on_delete=models.CASCADE, related_name="stock_levels")
    quantity = models.IntegerField("cantidad", default=0)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["product", "branch"], name="unique_stock_per_branch")]


class StockMovement(models.Model):
    class Kind(models.TextChoices):
        PURCHASE = "purchase", "Ingreso de mercadería"
        SALE = "sale", "Venta"
        RETURN = "return", "Devolución"
        ADJUST = "adjust", "Ajuste"
        TRANSFER_IN = "transfer_in", "Traslado recibido"
        TRANSFER_OUT = "transfer_out", "Traslado enviado"

    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="stock_movements")
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="movements")
    branch = models.ForeignKey("gyms.Branch", on_delete=models.CASCADE, related_name="stock_movements")
    kind = models.CharField(max_length=20, choices=Kind.choices)
    quantity = models.IntegerField("cantidad", help_text="Positiva entra, negativa sale")
    balance = models.IntegerField("saldo después", default=0)
    unit_cost = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    reason = models.CharField("motivo", max_length=200, blank=True)
    order = models.ForeignKey("store.Order", on_delete=models.SET_NULL, null=True, blank=True, related_name="movements")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]


class Order(TimeStampedModel):
    """Una venta de la tienda. Del mostrador nace pagada; desde la app del socio nace pendiente."""

    class Status(models.TextChoices):
        PENDING = "pending", "Por retirar y pagar"
        PAID = "paid", "Pagada"
        CANCELLED = "cancelled", "Anulada"

    class Channel(models.TextChoices):
        DESK = "desk", "Mostrador"
        APP = "app", "App del socio"

    class Method(models.TextChoices):
        CASH = "cash", "Efectivo"
        TRANSFER = "transfer", "Transferencia"
        CARD = "card", "Tarjeta"

    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="orders")
    branch = models.ForeignKey("gyms.Branch", on_delete=models.PROTECT, related_name="orders")
    number = models.PositiveIntegerField("número")
    member = models.ForeignKey("gyms.GymMember", on_delete=models.SET_NULL, null=True, blank=True, related_name="orders")
    customer_name = models.CharField("cliente", max_length=150, blank=True)
    channel = models.CharField(max_length=10, choices=Channel.choices, default=Channel.DESK)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PAID)
    method = models.CharField("forma de pago", max_length=10, choices=Method.choices, blank=True)
    subtotal = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0"))
    discount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0"))
    discount_reason = models.CharField(max_length=80, blank=True)
    tax = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0"))
    total = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0"))
    notes = models.CharField("notas", max_length=200, blank=True)
    paid_at = models.DateTimeField(null=True, blank=True)
    cancelled_reason = models.CharField(max_length=200, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")

    class Meta:
        verbose_name = "venta"
        ordering = ["-created_at", "-id"]
        constraints = [models.UniqueConstraint(fields=["gym", "number"], name="unique_order_number_per_gym")]

    def __str__(self):
        return f"Venta {self.number}"


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey(Product, on_delete=models.PROTECT, related_name="order_items")
    name = models.CharField(max_length=120)
    quantity = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    tax_rate = models.DecimalField(max_digits=5, decimal_places=2)
    discount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0"))
    subtotal = models.DecimalField(max_digits=10, decimal_places=2)
    tax = models.DecimalField(max_digits=10, decimal_places=2)
    total = models.DecimalField(max_digits=10, decimal_places=2)
