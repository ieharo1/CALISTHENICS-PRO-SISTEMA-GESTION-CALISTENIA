from rest_framework import serializers

from . import sri
from .models import Invoice, InvoiceSettings


class InvoiceSettingsSerializer(serializers.ModelSerializer):
    environment_display = serializers.SerializerMethodField()

    class Meta:
        model = InvoiceSettings
        fields = ["enabled", "environment", "environment_display", "ruc", "legal_name", "trade_name", "head_office_address",
                  "establishment", "emission_point", "next_sequential", "keep_accounting", "special_taxpayer", "rimpe",
                  "membership_tax_rate", "auto_store"]
        read_only_fields = ["environment"]

    def get_environment_display(self, obj):
        return "Pruebas"

    def validate_ruc(self, value):
        value = value.strip()
        if value and not sri.valid_ruc(value):
            raise serializers.ValidationError("El RUC no es válido. Revisa los 13 dígitos.")
        return value

    def _three(self, value, label):
        if not (len(value) == 3 and value.isdigit() and value != "000"):
            raise serializers.ValidationError(f"El {label} son 3 dígitos, por ejemplo 001.")
        return value

    def validate_establishment(self, value):
        return self._three(value, "establecimiento")

    def validate_emission_point(self, value):
        return self._three(value, "punto de emisión")

    def validate(self, attrs):
        enabled = attrs.get("enabled", self.instance.enabled if self.instance else False)
        if enabled:
            ruc = attrs.get("ruc", self.instance.ruc if self.instance else "")
            name = attrs.get("legal_name", self.instance.legal_name if self.instance else "")
            addr = attrs.get("head_office_address", self.instance.head_office_address if self.instance else "")
            errors = {}
            if not ruc:
                errors["ruc"] = "Para activar la facturación hace falta el RUC."
            if not name:
                errors["legal_name"] = "Hace falta la razón social."
            if not addr:
                errors["head_office_address"] = "Hace falta la dirección matriz."
            if errors:
                raise serializers.ValidationError(errors)
        return attrs


class InvoiceSerializer(serializers.ModelSerializer):
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    id_type_display = serializers.CharField(source="get_customer_id_type_display", read_only=True)
    payment_display = serializers.CharField(source="get_payment_code_display", read_only=True)
    branch_name = serializers.CharField(source="branch.name", read_only=True, default=None)
    source = serializers.SerializerMethodField()
    issuer = serializers.SerializerMethodField()

    class Meta:
        model = Invoice
        exclude = ["gym", "created_by"]

    def get_source(self, obj):
        if obj.order_id:
            return {"kind": "order", "label": f"Venta {obj.order.number} de la tienda", "id": obj.order_id}
        if obj.payment_id:
            return {"kind": "payment", "label": "Pago de membresía", "id": obj.payment_id}
        return None

    def get_issuer(self, obj):
        cfg = getattr(obj.gym, "invoice_settings", None)
        if cfg is None:
            return None
        return {"ruc": cfg.ruc, "legal_name": cfg.legal_name, "trade_name": cfg.trade_name, "address": cfg.head_office_address,
                "keep_accounting": cfg.keep_accounting, "special_taxpayer": cfg.special_taxpayer, "rimpe": cfg.get_rimpe_display() if cfg.rimpe else "",
                "branch_address": obj.branch.address if obj.branch else ""}

    def to_representation(self, obj):
        data = super().to_representation(obj)
        if not self.context.get("with_xml"):
            data.pop("xml", None)
        return data


class InvoiceCreateSerializer(serializers.Serializer):
    order = serializers.IntegerField(required=False)
    payment = serializers.IntegerField(required=False)
    customer_id_type = serializers.ChoiceField(choices=Invoice.IdType.choices, default="07")
    customer_id = serializers.CharField(required=False, allow_blank=True, max_length=20)
    customer_name = serializers.CharField(required=False, allow_blank=True, max_length=300)
    customer_email = serializers.EmailField(required=False, allow_blank=True)
    customer_address = serializers.CharField(required=False, allow_blank=True, max_length=300)
    customer_phone = serializers.CharField(required=False, allow_blank=True, max_length=20)

    def validate(self, attrs):
        if bool(attrs.get("order")) == bool(attrs.get("payment")):
            raise serializers.ValidationError({"detail": "Elige una venta o un pago para facturar."})
        return attrs
