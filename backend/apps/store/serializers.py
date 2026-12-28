from rest_framework import serializers

from apps.core.serializers import GymScopedPrimaryKeyField
from apps.gyms.models import Branch, GymMember

from .models import Order, OrderItem, Product, StockMovement


class ProductSerializer(serializers.ModelSerializer):
    category_display = serializers.CharField(source="get_category_display", read_only=True)
    price_with_tax = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    stock = serializers.SerializerMethodField()
    stock_by_branch = serializers.SerializerMethodField()
    low_stock = serializers.SerializerMethodField()
    initial_stock = serializers.IntegerField(write_only=True, required=False, min_value=0)
    rating = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            "id", "name", "category", "category_display", "brand", "description", "sku", "price", "cost", "tax_rate",
            "price_with_tax", "track_stock", "min_stock", "color", "vip_only", "is_active", "stock", "stock_by_branch",
            "low_stock", "initial_stock", "rating", "created_at",
        ]
        read_only_fields = ["id", "created_at"]

    def _staff(self):
        m = self.context.get("membership")
        return bool(m and m.is_staff)

    def to_representation(self, obj):
        data = super().to_representation(obj)
        if not self._staff():
            for k in ("cost", "stock_by_branch", "sku", "min_stock"):
                data.pop(k, None)
        return data

    def _levels(self, obj):
        cache = getattr(obj, "_levels_cache", None)
        if cache is None:
            cache = list(obj.stock_levels.all())
            obj._levels_cache = cache
        return cache

    def get_stock(self, obj):
        if not obj.track_stock:
            return None
        branch = self.context.get("branch")
        return sum(s.quantity for s in self._levels(obj) if branch is None or s.branch_id == branch.id)

    def get_stock_by_branch(self, obj):
        names = {b.id: b.name for b in self.context.get("branches", [])}
        return [{"branch": s.branch_id, "name": names.get(s.branch_id, ""), "quantity": s.quantity} for s in self._levels(obj)]

    def get_low_stock(self, obj):
        stock = self.get_stock(obj)
        return stock is not None and stock <= obj.min_stock

    def get_rating(self, obj):
        avg = getattr(obj, "rating_avg", None)
        return {"avg": round(float(avg), 1) if avg else None, "count": getattr(obj, "rating_count", 0) or 0}

    def validate_name(self, value):
        gym = self.context.get("gym")
        qs = Product.objects.filter(gym=gym, name__iexact=value.strip())
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("Ya hay un producto con ese nombre.")
        return value.strip()


class StockMovementSerializer(serializers.ModelSerializer):
    kind_display = serializers.CharField(source="get_kind_display", read_only=True)
    branch_name = serializers.CharField(source="branch.name", read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True)
    by = serializers.CharField(source="created_by.get_full_name", read_only=True, default=None)
    order_number = serializers.IntegerField(source="order.number", read_only=True, default=None)

    class Meta:
        model = StockMovement
        fields = ["id", "product", "product_name", "branch", "branch_name", "kind", "kind_display", "quantity", "balance",
                  "unit_cost", "reason", "order_number", "by", "created_at"]


class StockActionSerializer(serializers.Serializer):
    branch_id = GymScopedPrimaryKeyField(queryset=Branch.objects.all())
    to_branch_id = GymScopedPrimaryKeyField(queryset=Branch.objects.all(), required=False)
    quantity = serializers.IntegerField()
    unit_cost = serializers.DecimalField(max_digits=10, decimal_places=2, required=False, allow_null=True)
    reason = serializers.CharField(required=False, allow_blank=True, max_length=200)


class OrderItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderItem
        fields = ["id", "product", "name", "quantity", "unit_price", "tax_rate", "discount", "subtotal", "tax", "total"]


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    method_display = serializers.CharField(source="get_method_display", read_only=True)
    channel_display = serializers.CharField(source="get_channel_display", read_only=True)
    branch_name = serializers.CharField(source="branch.name", read_only=True)
    member_info = serializers.SerializerMethodField()
    by = serializers.CharField(source="created_by.get_full_name", read_only=True, default=None)
    invoice = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = ["id", "number", "branch", "branch_name", "member", "member_info", "customer_name", "channel", "channel_display",
                  "status", "status_display", "method", "method_display", "subtotal", "discount", "discount_reason", "tax", "total",
                  "notes", "paid_at", "cancelled_reason", "items", "by", "invoice", "created_at"]

    def get_member_info(self, obj):
        if not obj.member_id:
            return None
        return {"id": obj.member_id, "name": obj.member.user.get_full_name(), "code": obj.member.code}

    def get_invoice(self, obj):
        inv = getattr(obj, "invoice", None)
        if inv is None:
            return None
        return {"id": inv.id, "number": inv.number, "status": inv.status, "status_display": inv.get_status_display()}


class OrderCreateSerializer(serializers.Serializer):
    class Line(serializers.Serializer):
        product = GymScopedPrimaryKeyField(queryset=Product.objects.all())
        quantity = serializers.IntegerField(min_value=1, max_value=999)

    items = Line(many=True)
    member = GymScopedPrimaryKeyField(queryset=GymMember.objects.all(), required=False, allow_null=True)
    customer_name = serializers.CharField(required=False, allow_blank=True, max_length=150)
    method = serializers.ChoiceField(choices=Order.Method.choices, required=False, allow_blank=True)
    discount_pct = serializers.DecimalField(max_digits=5, decimal_places=2, required=False, allow_null=True)
    discount_reason = serializers.CharField(required=False, allow_blank=True, max_length=80)
    notes = serializers.CharField(required=False, allow_blank=True, max_length=200)
    branch_id = GymScopedPrimaryKeyField(queryset=Branch.objects.all(), required=False, allow_null=True)
