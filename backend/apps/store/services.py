from decimal import Decimal

from django.db import IntegrityError, transaction
from django.db.models import Max
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from .models import Order, OrderItem, StockLevel, StockMovement, money


def is_vip(member):
    if member is None:
        return False
    from apps.memberships.selectors import current_subscription

    sub = current_subscription(member)
    return bool(sub and sub.plan.is_vip)


def fmt_pct(pct):
    pct = Decimal(pct)
    return str(pct.to_integral()) if pct == pct.to_integral() else str(pct.normalize())


def vip_discount_pct(gym):
    return Decimal(gym.vip_store_discount or 0)


@transaction.atomic
def move_stock(product, branch, quantity, kind, by=None, reason="", order=None, unit_cost=None, allow_negative=False):
    level, _ = StockLevel.objects.select_for_update().get_or_create(product=product, branch=branch)
    new = level.quantity + quantity
    if new < 0 and not allow_negative:
        raise ValidationError({"quantity": f"Solo quedan {level.quantity} de {product.name} en {branch.name}."})
    level.quantity = new
    level.save(update_fields=["quantity"])
    return StockMovement.objects.create(
        gym=product.gym, product=product, branch=branch, kind=kind, quantity=quantity, balance=new,
        unit_cost=unit_cost, reason=reason[:200], order=order, created_by=by,
    )


def _next_number(gym):
    return (Order.objects.filter(gym=gym).aggregate(m=Max("number"))["m"] or 0) + 1


def price_lines(items, discount_pct=Decimal("0")):
    """``items`` = [(product, quantity)]. Devuelve líneas y totales con el descuento aplicado antes del IVA."""
    lines, totals = [], {"subtotal": Decimal("0"), "discount": Decimal("0"), "tax": Decimal("0"), "total": Decimal("0")}
    for product, qty in items:
        gross = product.price * qty
        disc = money(gross * discount_pct / 100)
        sub = money(gross - disc)
        tax = money(sub * product.tax_rate / 100)
        lines.append({"product": product, "name": product.name, "quantity": qty, "unit_price": product.price,
                      "tax_rate": product.tax_rate, "discount": disc, "subtotal": sub, "tax": tax, "total": sub + tax})
        totals["subtotal"] += money(gross)
        totals["discount"] += disc
        totals["tax"] += tax
        totals["total"] += sub + tax
    return lines, totals


def create_order(*, gym, branch, items, by=None, member=None, customer_name="", channel=Order.Channel.DESK,
                 method="", discount_pct=None, discount_reason="", notes=""):
    if not items:
        raise ValidationError({"items": "Agrega al menos un producto."})
    merged = {}
    for product, qty in items:
        if qty < 1:
            raise ValidationError({"items": "Las cantidades deben ser mayores a cero."})
        if product.gym_id != gym.id or not product.is_active:
            raise ValidationError({"items": f"{product.name} no está a la venta."})
        merged[product] = merged.get(product, 0) + qty
    vip = is_vip(member)
    for product in merged:
        if product.vip_only and not vip:
            raise ValidationError({"items": f"{product.name} es solo para socios VIP."})
    pct = Decimal("0")
    if discount_pct not in (None, ""):
        pct = Decimal(str(discount_pct))
        if pct < 0 or pct > 100:
            raise ValidationError({"discount_pct": "El descuento va de 0 a 100 %."})
    elif vip and vip_discount_pct(gym) > 0:
        pct = vip_discount_pct(gym)
        discount_reason = discount_reason or f"Descuento VIP {fmt_pct(pct)} %"
    paid = channel == Order.Channel.DESK
    if paid and method not in Order.Method.values:
        raise ValidationError({"method": "Elige cómo pagó el cliente."})
    lines, totals = price_lines(list(merged.items()), pct)
    for attempt in range(3):
        try:
            with transaction.atomic():
                order = Order.objects.create(
                    gym=gym, branch=branch, number=_next_number(gym), member=member,
                    customer_name=customer_name or (member.user.get_full_name() if member else "Consumidor final"),
                    channel=channel, status=Order.Status.PAID if paid else Order.Status.PENDING, method=method if paid else "",
                    discount_reason=discount_reason if totals["discount"] else "", notes=notes[:200],
                    paid_at=timezone.now() if paid else None, created_by=by, **totals,
                )
                for line in lines:
                    OrderItem.objects.create(order=order, **line)
                    if line["product"].track_stock:
                        move_stock(line["product"], branch, -line["quantity"], StockMovement.Kind.SALE, by=by,
                                   reason=f"Venta {order.number}", order=order)
                if not paid:
                    transaction.on_commit(lambda o=order: _notify_new_app_order(o))
                return order
        except IntegrityError:
            if attempt == 2:
                raise
    return None


def _notify_new_app_order(order):
    from apps.core.access import has_perm
    from apps.gyms.models import GymMember
    from apps.notifications.services import notify

    staff = [m for m in GymMember.objects.filter(gym=order.gym, is_active=True, role__in=GymMember.STAFF_ROLES).select_related("user", "gym")
             if has_perm(m, "store.sell") and (m.allowed_branch_ids() is None or order.branch_id in m.allowed_branch_ids())]
    notify(staff, kind="staff", title=f"Pedido {order.number} de {order.customer_name}",
           body=f"{order.items.count()} productos por {order.total}. Lo retira en {order.branch.name}.", link="/tienda/ventas?status=pending", email=False)
    notify([order.member], kind="order", title=f"Reservaste el pedido {order.number}",
           body=f"Total {order.total}. Págalo y retíralo en recepción de {order.branch.name}.", link="/mis-compras", email=True)


@transaction.atomic
def pay_order(order, method, by=None):
    order = Order.objects.select_for_update().get(pk=order.pk)
    if order.status != Order.Status.PENDING:
        raise ValidationError({"detail": "Esta venta ya no está pendiente."})
    if method not in Order.Method.values:
        raise ValidationError({"method": "Elige cómo pagó el cliente."})
    order.status, order.method, order.paid_at = Order.Status.PAID, method, timezone.now()
    order.save(update_fields=["status", "method", "paid_at", "updated_at"])
    if order.member_id and order.channel == Order.Channel.APP:
        from apps.notifications.services import notify

        transaction.on_commit(lambda: notify([order.member], kind="order", title=f"Retiraste tu pedido {order.number}",
                                             body=f"Pagaste {order.total} en {order.branch.name}. ¡Gracias por tu compra!", link="/mis-compras", email=False))
    return order


@transaction.atomic
def cancel_order(order, reason="", by=None):
    order = Order.objects.select_for_update().get(pk=order.pk)
    if order.status == Order.Status.CANCELLED:
        raise ValidationError({"detail": "Esta venta ya estaba anulada."})
    invoice = getattr(order, "invoice", None)
    if invoice is not None and invoice.status != "voided":
        invoice.void(reason or f"Venta {order.number} anulada")
    for item in order.items.select_related("product"):
        if item.product.track_stock:
            move_stock(item.product, order.branch, item.quantity, StockMovement.Kind.RETURN, by=by,
                       reason=f"Anulación de la venta {order.number}", order=order)
    order.status, order.cancelled_reason = Order.Status.CANCELLED, reason[:200]
    order.save(update_fields=["status", "cancelled_reason", "updated_at"])
    return order


def low_stock(gym, branch=None):
    """Productos con stock en o bajo el mínimo, por sede."""
    qs = StockLevel.objects.filter(product__gym=gym, product__is_active=True, product__track_stock=True).select_related("product", "branch")
    if branch is not None:
        qs = qs.filter(branch=branch)
    return [s for s in qs if s.quantity <= s.product.min_stock]

