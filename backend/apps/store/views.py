from datetime import timedelta

from django.db.models import Avg, Count, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from apps.core.access import HasPerm, has_perm
from apps.core.audit import audit, diff
from apps.core.permissions import IsGymMember
from apps.core.viewsets import GymModelViewSet

from .models import Order, OrderItem, Product, StockMovement
from .serializers import (
    OrderCreateSerializer, OrderSerializer, ProductSerializer, StockActionSerializer, StockMovementSerializer,
)
from .services import cancel_order, create_order, fmt_pct, is_vip, low_stock, move_stock, pay_order, vip_discount_pct


def pick_branch(view, explicit=None):
    """Sede de la operación: la indicada, la elegida en el menú, la única del empleado o la principal."""
    if explicit is not None:
        allowed = view.membership.allowed_branch_ids() if view.membership.is_staff else None
        if allowed is not None and explicit.id not in allowed:
            raise PermissionDenied("No trabajas en esa sede.")
        return explicit
    if view.branch is not None:
        return view.branch
    m = view.membership
    if not m.is_staff and m.home_branch_id and m.home_branch.is_active:
        return m.home_branch
    allowed = m.allowed_branch_ids() if m.is_staff else None
    branches = view.gym.branches.filter(is_active=True)
    if allowed:
        branches = branches.filter(id__in=allowed)
    return branches.order_by("-is_main", "name").first()


class ProductViewSet(GymModelViewSet):
    model = Product
    serializer_class = ProductSerializer
    filterset_fields = ["category", "is_active", "vip_only", "track_stock"]
    search_fields = ["name", "brand", "sku"]
    ordering_fields = ["name", "price", "category"]

    def get_permissions(self):
        if self.request.method in permissions.SAFE_METHODS and self.action != "movements":
            return [IsGymMember()]
        return [HasPerm("store.manage")()]

    def get_base_queryset(self):
        qs = Product.objects.prefetch_related("stock_levels").annotate(
            rating_avg=Avg("ratings__stars"), rating_count=Count("ratings", distinct=True)
        ) if hasattr(Product, "ratings") else Product.objects.prefetch_related("stock_levels")
        if not self.membership or not self.membership.is_staff:
            qs = qs.filter(is_active=True)
            if not is_vip(self.membership):
                qs = qs.filter(vip_only=False)
        from django.db.models import Case, IntegerField, Value, When

        order = ["supplements", "drinks", "snacks", "apparel", "accessories", "services"]
        qs = qs.annotate(cat_order=Case(*[When(category=c, then=Value(i)) for i, c in enumerate(order)], output_field=IntegerField()))
        qs = qs.order_by("cat_order", "name")
        if self.request.query_params.get("low") == "1":
            ids = [s.product_id for s in low_stock(self.gym, self.branch)]
            qs = qs.filter(id__in=ids)
        return qs

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx["branch"] = getattr(self, "branch", None)
        ctx["branches"] = list(self.gym.branches.all()) if self.gym else []
        return ctx

    def perform_create(self, serializer):
        initial = serializer.validated_data.pop("initial_stock", 0)
        product = serializer.save(gym=self.gym)
        if initial and product.track_stock:
            branch = pick_branch(self)
            move_stock(product, branch, initial, StockMovement.Kind.PURCHASE, by=self.request.user, reason="Stock inicial",
                       unit_cost=product.cost)
        audit(self.request, "product.create", f"Creó el producto {product.name} a {product.price}", product)

    def perform_update(self, serializer):
        serializer.validated_data.pop("initial_stock", None)
        changes = diff(serializer.instance, serializer.validated_data)
        product = serializer.save()
        audit(self.request, "product.update", f"Editó el producto {product.name}", product, changes)

    def destroy(self, request, *args, **kwargs):
        product = self.get_object()
        if product.order_items.exists():
            product.is_active = False
            product.save(update_fields=["is_active", "updated_at"])
            audit(request, "product.deactivate", f"Retiró de la venta {product.name}", product)
            return Response({"detail": "Tiene ventas, así que lo retiramos de la venta en lugar de borrarlo."})
        audit(request, "product.delete", f"Borró el producto {product.name}", product)
        product.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    def _stock_action(self, request, kind):
        product = self.get_object()
        if not product.track_stock:
            raise ValidationError({"detail": "Este producto no controla inventario."})
        s = StockActionSerializer(data=request.data, context=self.get_serializer_context())
        s.is_valid(raise_exception=True)
        d = s.validated_data
        branch = pick_branch(self, d["branch_id"])
        qty, reason = d["quantity"], d.get("reason", "")
        if kind == "restock":
            if qty < 1:
                raise ValidationError({"quantity": "Ingresa una cantidad mayor a cero."})
            move_stock(product, branch, qty, StockMovement.Kind.PURCHASE, by=request.user, reason=reason or "Ingreso de mercadería",
                       unit_cost=d.get("unit_cost"))
            summary = f"Ingresó {qty} de {product.name} en {branch.name}"
        elif kind == "adjust":
            if qty < 0:
                raise ValidationError({"quantity": "El conteo no puede ser negativo."})
            if not reason:
                raise ValidationError({"reason": "Escribe el motivo del ajuste."})
            current = product.stock_in(branch)
            delta = qty - current
            if delta == 0:
                raise ValidationError({"quantity": "El conteo es igual al stock actual."})
            move_stock(product, branch, delta, StockMovement.Kind.ADJUST, by=request.user, reason=reason)
            summary = f"Ajustó {product.name} en {branch.name} de {current} a {qty} ({reason})"
        else:
            to = d.get("to_branch_id")
            if to is None or to == branch:
                raise ValidationError({"to_branch_id": "Elige otra sede de destino."})
            if qty < 1:
                raise ValidationError({"quantity": "Ingresa una cantidad mayor a cero."})
            move_stock(product, branch, -qty, StockMovement.Kind.TRANSFER_OUT, by=request.user, reason=f"Hacia {to.name}")
            move_stock(product, to, qty, StockMovement.Kind.TRANSFER_IN, by=request.user, reason=f"Desde {branch.name}")
            summary = f"Trasladó {qty} de {product.name} de {branch.name} a {to.name}"
        audit(request, f"stock.{kind}", summary, product)
        product = self.get_queryset().get(pk=product.pk)
        return Response(self.get_serializer(product).data)

    @action(detail=True, methods=["post"])
    def restock(self, request, pk=None):
        return self._stock_action(request, "restock")

    @action(detail=True, methods=["post"])
    def adjust(self, request, pk=None):
        return self._stock_action(request, "adjust")

    @action(detail=True, methods=["post"])
    def transfer(self, request, pk=None):
        return self._stock_action(request, "transfer")

    @action(detail=False, methods=["get"])
    def movements(self, request):
        qs = StockMovement.objects.filter(gym=self.gym).select_related("product", "branch", "created_by", "order")
        qs = self.filter_by_branch(qs)
        if request.query_params.get("product"):
            qs = qs.filter(product_id=request.query_params["product"])
        if request.query_params.get("kind"):
            qs = qs.filter(kind=request.query_params["kind"])
        page = self.paginate_queryset(qs)
        return self.get_paginated_response(StockMovementSerializer(page, many=True).data)


class OrderViewSet(GymModelViewSet):
    model = Order
    serializer_class = OrderSerializer
    filterset_fields = ["status", "channel", "method", "member"]
    search_fields = ["customer_name", "member__user__first_name", "member__user__last_name"]
    http_method_names = ["get", "post", "head", "options"]

    def get_permissions(self):
        if self.action in ("list", "retrieve", "create", "cancel", "quote"):
            return [IsGymMember()]
        return [HasPerm("store.sell")()]

    def _seller(self):
        return has_perm(self.membership, "store.sell")

    def get_base_queryset(self):
        qs = Order.objects.select_related("branch", "member__user", "created_by").prefetch_related("items")
        try:
            qs = qs.select_related("invoice")
        except Exception:
            pass
        if not self._seller():
            return qs.filter(member=self.membership)
        qs = self.filter_by_branch(qs)
        if self.request.query_params.get("date"):
            qs = qs.filter(created_at__date=self.request.query_params["date"])
        return qs

    def create(self, request, *args, **kwargs):
        s = OrderCreateSerializer(data=request.data, context=self.get_serializer_context())
        s.is_valid(raise_exception=True)
        d = s.validated_data
        items = [(line["product"], line["quantity"]) for line in d["items"]]
        if self._seller():
            branch = pick_branch(self, d.get("branch_id"))
            member = d.get("member")
            order = create_order(gym=self.gym, branch=branch, items=items, by=request.user, member=member,
                                 customer_name=d.get("customer_name", ""), method=d.get("method", ""),
                                 discount_pct=d.get("discount_pct"), discount_reason=d.get("discount_reason", ""),
                                 notes=d.get("notes", ""))
            audit(request, "order.create", f"Vendió en tienda {order.customer_name} por {order.total} (venta {order.number})", order)
        else:
            branch = pick_branch(self, d.get("branch_id")) if d.get("branch_id") else pick_branch(self)
            order = create_order(gym=self.gym, branch=branch, items=items, by=request.user, member=self.membership,
                                 channel=Order.Channel.APP, notes=d.get("notes", ""))
        order = self.get_base_queryset().get(pk=order.pk) if self._seller() else Order.objects.get(pk=order.pk)
        return Response(OrderSerializer(order, context=self.get_serializer_context()).data, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=["post"])
    def quote(self, request):
        """Calcula totales del carrito sin guardar nada (descuento VIP incluido)."""
        from .services import price_lines

        s = OrderCreateSerializer(data=request.data, context=self.get_serializer_context())
        s.is_valid(raise_exception=True)
        d = s.validated_data
        member = d.get("member") if self._seller() else self.membership
        pct = d.get("discount_pct")
        reason = d.get("discount_reason", "")
        if pct in (None, "") and is_vip(member) and vip_discount_pct(self.gym) > 0:
            pct = vip_discount_pct(self.gym)
            reason = f"Descuento VIP {fmt_pct(pct)} %"
        lines, totals = price_lines([(x["product"], x["quantity"]) for x in d["items"]], pct or 0)
        return Response({**{k: str(v) for k, v in totals.items()}, "discount_reason": reason if totals["discount"] else "",
                         "vip": is_vip(member)})

    @action(detail=True, methods=["post"])
    def pay(self, request, pk=None):
        order = pay_order(self.get_object(), request.data.get("method", ""), by=request.user)
        audit(request, "order.pay", f"Cobró la venta {order.number} de {order.customer_name} por {order.total}", order)
        return Response(OrderSerializer(self.get_queryset().get(pk=order.pk), context=self.get_serializer_context()).data)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        order = self.get_object()
        if not self._seller() and order.status != Order.Status.PENDING:
            raise PermissionDenied("Solo puedes anular pedidos que aún no retiras.")
        if self._seller() and order.status == Order.Status.PAID and not request.data.get("reason"):
            raise ValidationError({"reason": "Escribe por qué anulas una venta pagada."})
        order = cancel_order(order, request.data.get("reason", "Anulado por el socio" if not self._seller() else ""), by=request.user)
        audit(request, "order.cancel", f"Anuló la venta {order.number} de {order.customer_name} ({order.cancelled_reason or 'sin motivo'})", order)
        return Response(OrderSerializer(Order.objects.get(pk=order.pk), context=self.get_serializer_context()).data)

    @action(detail=False, methods=["get"])
    def summary(self, request):
        today = timezone.localdate()
        base = self.filter_by_branch(Order.objects.filter(gym=self.gym))
        paid = base.filter(status=Order.Status.PAID)
        today_paid = paid.filter(paid_at__date=today)
        since = today - timedelta(days=29)
        series = {r["d"]: float(r["t"]) for r in paid.filter(paid_at__date__gte=since).annotate(d=TruncDate("paid_at"))
                  .values("d").annotate(t=Sum("total"))}
        top = (OrderItem.objects.filter(order__in=paid.filter(paid_at__date__gte=since)).values("product", "name")
               .annotate(qty=Sum("quantity"), total=Sum("total")).order_by("-qty")[:5])
        return Response({
            "today_total": float(today_paid.aggregate(t=Sum("total"))["t"] or 0),
            "today_orders": today_paid.count(),
            "month_total": float(paid.filter(paid_at__date__gte=today.replace(day=1)).aggregate(t=Sum("total"))["t"] or 0),
            "pending": base.filter(status=Order.Status.PENDING).count(),
            "low_stock": len(low_stock(self.gym, self.branch)),
            "series": [{"date": (since + timedelta(days=i)).isoformat(), "total": series.get(since + timedelta(days=i), 0)} for i in range(30)],
            "top": [{"product": t["product"], "name": t["name"], "quantity": t["qty"], "total": float(t["total"])} for t in top],
            "by_method": [{"method": r["method"], "total": float(r["t"])} for r in today_paid.values("method").annotate(t=Sum("total"))],
        })


