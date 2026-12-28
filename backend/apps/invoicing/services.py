from decimal import Decimal

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.store.models import money

from . import sri
from .models import Invoice, InvoiceSettings

METHOD_TO_SRI = {"cash": "01", "card": "19", "transfer": "20"}


def settings_for(gym):
    cfg, _ = InvoiceSettings.objects.get_or_create(gym=gym)
    return cfg


def check_settings(cfg):
    problems = []
    if not cfg.enabled:
        problems.append("Activa la facturación en los ajustes de facturación.")
    if not sri.valid_ruc(cfg.ruc):
        problems.append("El RUC del gimnasio no es válido.")
    if not cfg.legal_name:
        problems.append("Falta la razón social.")
    if not cfg.head_office_address:
        problems.append("Falta la dirección matriz.")
    return problems


def _customer(data, total):
    id_type = data.get("customer_id_type") or "07"
    ident = (data.get("customer_id") or "").strip()
    name = (data.get("customer_name") or "").strip()
    if id_type == "07":
        if total > sri.FINAL_CONSUMER_LIMIT:
            raise ValidationError({"customer_id": "Para ventas de más de $50 el SRI pide los datos del cliente."})
        ident, name = sri.FINAL_CONSUMER_ID, "CONSUMIDOR FINAL"
    if not sri.valid_identification(id_type, ident):
        msg = {"04": "El RUC no es válido.", "05": "La cédula no es válida.", "06": "El pasaporte no es válido."}.get(id_type, "La identificación no es válida.")
        raise ValidationError({"customer_id": [msg]})
    if not name:
        raise ValidationError({"customer_name": "Escribe el nombre o la razón social del cliente."})
    return {
        "customer_id_type": id_type, "customer_id": ident, "customer_name": name[:300],
        "customer_email": (data.get("customer_email") or "").strip(), "customer_address": (data.get("customer_address") or "").strip(),
        "customer_phone": (data.get("customer_phone") or "").strip(),
    }


@transaction.atomic
def _issue(gym, *, branch, lines, payment_code, customer, by=None, order=None, payment=None, member=None):
    cfg = InvoiceSettings.objects.select_for_update().get(pk=settings_for(gym).pk)
    problems = check_settings(cfg)
    if problems:
        raise ValidationError({"detail": " ".join(problems)})
    sub0 = sum((Decimal(str(x["subtotal"])) for x in lines if Decimal(str(x["tax_rate"])) == 0), Decimal("0"))
    subt = sum((Decimal(str(x["subtotal"])) for x in lines if Decimal(str(x["tax_rate"])) != 0), Decimal("0"))
    tax = sum((Decimal(str(x["tax"])) for x in lines), Decimal("0"))
    discount = sum((Decimal(str(x["discount"])) for x in lines), Decimal("0"))
    total = sub0 + subt + tax
    customer = _customer(customer, total)
    seq = cfg.next_sequential
    today = timezone.localdate()
    rates = {Decimal(str(x["tax_rate"])) for x in lines if Decimal(str(x["tax_rate"])) != 0}
    inv = Invoice(
        gym=gym, branch=branch, order=order, payment=payment, member=member, sequential=seq,
        number=f"{cfg.establishment}-{cfg.emission_point}-{seq:09d}",
        access_key=sri.build_access_key(today, cfg.ruc, cfg.environment, cfg.establishment, cfg.emission_point, seq),
        issue_date=today, environment=cfg.environment, lines=lines, subtotal_0=sub0, subtotal_taxed=subt,
        tax_rate=max(rates) if rates else Decimal("0"), discount=discount, tax=tax, total=total, payment_code=payment_code,
        created_by=by, **customer,
    )
    inv.xml = sri.sign_for_testing(sri.build_invoice_xml(inv, cfg), cfg.signing_secret)
    inv.save()
    cfg.next_sequential = seq + 1
    cfg.save(update_fields=["next_sequential", "updated_at"])
    return inv


def invoice_order(order, customer, by=None):
    if order.status != "paid":
        raise ValidationError({"detail": "Solo se factura una venta pagada."})
    if Invoice.objects.filter(order=order).exclude(status=Invoice.Status.VOIDED).exists():
        raise ValidationError({"detail": "Esta venta ya tiene factura."})
    Invoice.objects.filter(order=order, status=Invoice.Status.VOIDED).update(order=None)
    lines = [{
        "code": item.product.sku or f"P{item.product_id}", "description": item.name, "quantity": item.quantity,
        "unit_price": str(item.unit_price), "discount": str(item.discount), "subtotal": str(item.subtotal),
        "tax_rate": str(item.tax_rate), "tax": str(item.tax),
    } for item in order.items.select_related("product")]
    return _issue(order.gym, branch=order.branch, lines=lines, payment_code=METHOD_TO_SRI.get(order.method, "01"),
                  customer=customer, by=by, order=order, member=order.member)


def invoice_payment(payment, customer, by=None):
    if Invoice.objects.filter(payment=payment).exclude(status=Invoice.Status.VOIDED).exists():
        raise ValidationError({"detail": "Este pago ya tiene factura."})
    Invoice.objects.filter(payment=payment, status=Invoice.Status.VOIDED).update(payment=None)
    cfg = settings_for(payment.gym)
    rate = cfg.membership_tax_rate
    base = money(payment.amount / (1 + rate / 100))
    tax = payment.amount - base
    plan = payment.subscription.plan.name if payment.subscription_id else "Servicio de gimnasio"
    lines = [{"code": "MEMB", "description": f"Membresía {plan}", "quantity": 1, "unit_price": str(base), "discount": "0.00",
              "subtotal": str(base), "tax_rate": str(rate), "tax": str(tax)}]
    return _issue(payment.gym, branch=payment.branch, lines=lines, payment_code=METHOD_TO_SRI.get(payment.method, "01"),
                  customer=customer, by=by, payment=payment, member=payment.member)


def simulate_authorization(invoice):
    """Revisa el comprobante como lo haría el SRI y lo marca autorizado. No hay conexión con el SRI."""
    cfg = settings_for(invoice.gym)
    messages = []
    if invoice.status == Invoice.Status.VOIDED:
        raise ValidationError({"detail": "La factura está anulada."})
    if invoice.status == Invoice.Status.AUTHORIZED:
        raise ValidationError({"detail": "La factura ya está autorizada."})
    if not sri.valid_ruc(cfg.ruc):
        messages.append("RUC del emisor inválido.")
    if not sri.valid_identification(invoice.customer_id_type, invoice.customer_id):
        messages.append("Identificación del comprador inválida.")
    key = invoice.access_key
    if len(key) != 49 or str(sri.access_key_check_digit(key[:48])) != key[48]:
        messages.append("Clave de acceso con dígito verificador incorrecto.")
    if not sri.verify_test_signature(invoice.xml, cfg.signing_secret):
        messages.append("La firma no corresponde al comprobante.")
    total = sum((Decimal(str(x["subtotal"])) + Decimal(str(x["tax"])) for x in invoice.lines), Decimal("0"))
    if money(total) != money(invoice.total):
        messages.append("Los totales no cuadran con el detalle.")
    if messages:
        invoice.status, invoice.messages = Invoice.Status.REJECTED, messages
    else:
        invoice.status, invoice.messages = Invoice.Status.AUTHORIZED, ["AUTORIZADO en ambiente de pruebas (simulado, no enviado al SRI)."]
        invoice.authorization_number, invoice.authorized_at = key, timezone.now()
    invoice.save(update_fields=["status", "messages", "authorization_number", "authorized_at", "updated_at"])
    return invoice


def email_invoice(invoice):
    """Manda la factura al correo del cliente (por el backend de correo configurado; por defecto, la consola)."""
    from apps.notifications.services import notify, send_email

    lines = "\n".join(f"  {x['quantity']} x {x['description']}: {x['subtotal']}" for x in invoice.lines)
    body = (f"Hola {invoice.customer_name}:\n\nTe enviamos tu factura electrónica {invoice.number} del {invoice.issue_date:%d/%m/%Y}.\n\n"
            f"{lines}\n\nIVA: {invoice.tax}\nTotal: {invoice.total}\nClave de acceso: {invoice.access_key}\n\n"
            "Documento emitido en AMBIENTE DE PRUEBAS: no tiene validez tributaria.")
    if invoice.customer_email:
        send_email(invoice.gym, invoice.customer_email, f"Factura {invoice.number}", body, "invoice")
    if invoice.member_id and invoice.status == Invoice.Status.AUTHORIZED:
        notify([invoice.member], kind="invoice", title=f"Tu factura {invoice.number} está lista", body=f"Total {invoice.total}.",
               link=f"/facturas/{invoice.id}", email=False)
