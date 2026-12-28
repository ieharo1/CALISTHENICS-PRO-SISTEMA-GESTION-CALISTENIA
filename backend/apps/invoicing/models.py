"""Facturación electrónica del SRI de Ecuador, solo en ambiente de pruebas.

El sistema arma el XML de la factura (versión 1.1.0), la clave de acceso de 49 dígitos
y una firma de prueba, y simula la autorización. **No se conecta con el SRI**: nada sale
del servidor. Para producción haría falta el certificado .p12 del gimnasio y los
servicios web del SRI.
"""

import secrets
from decimal import Decimal

from django.conf import settings
from django.db import models

from apps.core.models import TimeStampedModel


def new_secret():
    return secrets.token_hex(16)


class InvoiceSettings(TimeStampedModel):
    class Rimpe(models.TextChoices):
        NONE = "", "General"
        ENTREPRENEUR = "emprendedor", "RIMPE emprendedor"
        POPULAR = "negocio_popular", "RIMPE negocio popular"

    gym = models.OneToOneField("gyms.Gym", on_delete=models.CASCADE, related_name="invoice_settings")
    enabled = models.BooleanField("facturación activa", default=False)
    environment = models.CharField("ambiente", max_length=1, default="1", editable=False, help_text="1 = pruebas. No hay producción.")
    ruc = models.CharField("RUC", max_length=13, blank=True)
    legal_name = models.CharField("razón social", max_length=300, blank=True)
    trade_name = models.CharField("nombre comercial", max_length=300, blank=True)
    head_office_address = models.CharField("dirección matriz", max_length=300, blank=True)
    establishment = models.CharField("establecimiento", max_length=3, default="001")
    emission_point = models.CharField("punto de emisión", max_length=3, default="001")
    next_sequential = models.PositiveIntegerField("próximo secuencial", default=1)
    keep_accounting = models.BooleanField("obligado a llevar contabilidad", default=False)
    special_taxpayer = models.CharField("contribuyente especial (resolución)", max_length=13, blank=True)
    rimpe = models.CharField("régimen", max_length=20, choices=Rimpe.choices, blank=True, default="")
    membership_tax_rate = models.DecimalField("IVA de membresías %", max_digits=5, decimal_places=2, default=Decimal("15"))
    auto_store = models.BooleanField("facturar cada venta de la tienda", default=False)
    signing_secret = models.CharField(max_length=64, default=new_secret, editable=False)


class Invoice(TimeStampedModel):
    class Status(models.TextChoices):
        SIGNED = "signed", "Firmada (pruebas)"
        AUTHORIZED = "authorized", "Autorizada (simulada)"
        REJECTED = "rejected", "Rechazada"
        VOIDED = "voided", "Anulada"

    class IdType(models.TextChoices):
        RUC = "04", "RUC"
        CEDULA = "05", "Cédula"
        PASSPORT = "06", "Pasaporte"
        FINAL = "07", "Consumidor final"

    class PaymentCode(models.TextChoices):
        CASH = "01", "Sin utilización del sistema financiero"
        CARD = "19", "Tarjeta de crédito"
        OTHER = "20", "Otros con utilización del sistema financiero"

    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="invoices")
    branch = models.ForeignKey("gyms.Branch", on_delete=models.SET_NULL, null=True, blank=True, related_name="invoices")
    order = models.OneToOneField("store.Order", on_delete=models.SET_NULL, null=True, blank=True, related_name="invoice")
    payment = models.OneToOneField("memberships.Payment", on_delete=models.SET_NULL, null=True, blank=True, related_name="invoice")
    member = models.ForeignKey("gyms.GymMember", on_delete=models.SET_NULL, null=True, blank=True, related_name="invoices")
    sequential = models.PositiveIntegerField()
    number = models.CharField("número", max_length=17)
    access_key = models.CharField("clave de acceso", max_length=49, unique=True)
    issue_date = models.DateField("fecha de emisión")
    environment = models.CharField(max_length=1, default="1")
    customer_id_type = models.CharField(max_length=2, choices=IdType.choices)
    customer_id = models.CharField("identificación", max_length=20)
    customer_name = models.CharField("razón social del cliente", max_length=300)
    customer_email = models.EmailField("correo", blank=True)
    customer_address = models.CharField("dirección", max_length=300, blank=True)
    customer_phone = models.CharField("teléfono", max_length=20, blank=True)
    lines = models.JSONField(default=list)
    subtotal_0 = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0"))
    subtotal_taxed = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0"))
    tax_rate = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal("15"))
    discount = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0"))
    tax = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0"))
    total = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0"))
    payment_code = models.CharField(max_length=2, choices=PaymentCode.choices, default=PaymentCode.CASH)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.SIGNED)
    xml = models.TextField(blank=True)
    messages = models.JSONField(default=list, blank=True)
    authorization_number = models.CharField(max_length=49, blank=True)
    authorized_at = models.DateTimeField(null=True, blank=True)
    void_reason = models.CharField(max_length=200, blank=True)
    emailed_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")

    class Meta:
        verbose_name = "factura"
        ordering = ["-created_at", "-id"]
        constraints = [models.UniqueConstraint(fields=["gym", "number"], name="unique_invoice_number_per_gym")]

    def __str__(self):
        return f"Factura {self.number}"

    def void(self, reason=""):
        self.status = self.Status.VOIDED
        self.void_reason = reason[:200]
        self.save(update_fields=["status", "void_reason", "updated_at"])
