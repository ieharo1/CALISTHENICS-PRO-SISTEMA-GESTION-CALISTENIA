"""Reglas del SRI: identificaciones, clave de acceso, XML de factura y firma de prueba."""

import base64
import hashlib
import hmac
import random
import xml.etree.ElementTree as ET
from decimal import Decimal

FINAL_CONSUMER_ID = "9999999999999"
FINAL_CONSUMER_LIMIT = Decimal("50.00")


def valid_cedula(value):
    if not value or len(value) != 10 or not value.isdigit():
        return False
    province, third = int(value[:2]), int(value[2])
    if not (1 <= province <= 24 or province == 30) or third >= 6:
        return False
    total = 0
    for i, ch in enumerate(value[:9]):
        n = int(ch) * (2 if i % 2 == 0 else 1)
        total += n - 9 if n > 9 else n
    return (10 - total % 10) % 10 == int(value[9])


def _mod11(digits, coefs):
    total = sum(int(d) * c for d, c in zip(digits, coefs))
    check = 11 - total % 11
    return 0 if check == 11 else check


def valid_ruc(value):
    if not value or len(value) != 13 or not value.isdigit():
        return False
    province, third = int(value[:2]), int(value[2])
    if not (1 <= province <= 24 or province == 30):
        return False
    if third < 6:
        return valid_cedula(value[:10]) and value[10:] != "000"
    if third == 9:
        check = _mod11(value[:9], [4, 3, 2, 7, 6, 5, 4, 3, 2])
        return check != 10 and check == int(value[9]) and value[10:] != "000"
    if third == 6:
        check = _mod11(value[:8], [3, 2, 7, 6, 5, 4, 3, 2])
        return check != 10 and check == int(value[8]) and value[9:] != "0000"
    return False


def valid_identification(id_type, value):
    if id_type == "04":
        return valid_ruc(value)
    if id_type == "05":
        return valid_cedula(value)
    if id_type == "06":
        return bool(value) and 3 <= len(value) <= 20
    if id_type == "07":
        return value == FINAL_CONSUMER_ID
    return False


def access_key_check_digit(key48):
    total, factor = 0, 2
    for ch in reversed(key48):
        total += int(ch) * factor
        factor = 2 if factor == 7 else factor + 1
    check = 11 - total % 11
    return {11: 0, 10: 1}.get(check, check)


def build_access_key(issue_date, ruc, environment, establishment, point, sequential, numeric_code=None, doc_type="01"):
    numeric_code = numeric_code or f"{random.randint(0, 99999999):08d}"
    key = (
        issue_date.strftime("%d%m%Y") + doc_type + ruc + environment + establishment + point + f"{sequential:09d}"
        + numeric_code + "1"
    )
    return key + str(access_key_check_digit(key))


def _money(v):
    return f"{Decimal(v):.2f}"


def build_invoice_xml(invoice, cfg):
    """XML del comprobante según la ficha técnica del SRI (factura 1.1.0)."""
    root = ET.Element("factura", id="comprobante", version="1.1.0")
    it = ET.SubElement(root, "infoTributaria")
    for tag, val in [
        ("ambiente", invoice.environment), ("tipoEmision", "1"), ("razonSocial", cfg.legal_name),
        ("nombreComercial", cfg.trade_name or cfg.legal_name), ("ruc", cfg.ruc), ("claveAcceso", invoice.access_key),
        ("codDoc", "01"), ("estab", cfg.establishment), ("ptoEmi", cfg.emission_point), ("secuencial", f"{invoice.sequential:09d}"),
        ("dirMatriz", cfg.head_office_address),
    ]:
        ET.SubElement(it, tag).text = val
    if cfg.rimpe:
        ET.SubElement(it, "contribuyenteRimpe").text = (
            "CONTRIBUYENTE RÉGIMEN RIMPE" if cfg.rimpe == "emprendedor" else "CONTRIBUYENTE NEGOCIO POPULAR - RÉGIMEN RIMPE"
        )
    info = ET.SubElement(root, "infoFactura")
    branch_address = invoice.branch.address if invoice.branch and invoice.branch.address else cfg.head_office_address
    fields = [("fechaEmision", invoice.issue_date.strftime("%d/%m/%Y")), ("dirEstablecimiento", branch_address)]
    if cfg.special_taxpayer:
        fields.append(("contribuyenteEspecial", cfg.special_taxpayer))
    fields += [
        ("obligadoContabilidad", "SI" if cfg.keep_accounting else "NO"),
        ("tipoIdentificacionComprador", invoice.customer_id_type), ("razonSocialComprador", invoice.customer_name),
        ("identificacionComprador", invoice.customer_id), ("totalSinImpuestos", _money(invoice.subtotal_0 + invoice.subtotal_taxed)),
        ("totalDescuento", _money(invoice.discount)),
    ]
    for tag, val in fields:
        ET.SubElement(info, tag).text = val
    taxes = ET.SubElement(info, "totalConImpuestos")
    groups = {}
    for line in invoice.lines:
        rate = Decimal(str(line["tax_rate"]))
        g = groups.setdefault(rate, {"base": Decimal("0"), "tax": Decimal("0")})
        g["base"] += Decimal(str(line["subtotal"]))
        g["tax"] += Decimal(str(line["tax"]))
    for rate, g in groups.items():
        t = ET.SubElement(taxes, "totalImpuesto")
        ET.SubElement(t, "codigo").text = "2"
        ET.SubElement(t, "codigoPorcentaje").text = _rate_code(rate)
        ET.SubElement(t, "baseImponible").text = _money(g["base"])
        ET.SubElement(t, "valor").text = _money(g["tax"])
    ET.SubElement(info, "propina").text = "0.00"
    ET.SubElement(info, "importeTotal").text = _money(invoice.total)
    ET.SubElement(info, "moneda").text = "DOLAR"
    pagos = ET.SubElement(info, "pagos")
    pago = ET.SubElement(pagos, "pago")
    ET.SubElement(pago, "formaPago").text = invoice.payment_code
    ET.SubElement(pago, "total").text = _money(invoice.total)
    details = ET.SubElement(root, "detalles")
    for line in invoice.lines:
        d = ET.SubElement(details, "detalle")
        ET.SubElement(d, "codigoPrincipal").text = str(line.get("code") or "SERV")
        ET.SubElement(d, "descripcion").text = line["description"]
        ET.SubElement(d, "cantidad").text = f"{Decimal(str(line['quantity'])):.2f}"
        ET.SubElement(d, "precioUnitario").text = f"{Decimal(str(line['unit_price'])):.4f}"
        ET.SubElement(d, "descuento").text = _money(line["discount"])
        ET.SubElement(d, "precioTotalSinImpuesto").text = _money(line["subtotal"])
        imp = ET.SubElement(ET.SubElement(d, "impuestos"), "impuesto")
        rate = Decimal(str(line["tax_rate"]))
        ET.SubElement(imp, "codigo").text = "2"
        ET.SubElement(imp, "codigoPorcentaje").text = _rate_code(rate)
        ET.SubElement(imp, "tarifa").text = f"{rate:.0f}"
        ET.SubElement(imp, "baseImponible").text = _money(line["subtotal"])
        ET.SubElement(imp, "valor").text = _money(line["tax"])
    extra = [(k, v) for k, v in (("Email", invoice.customer_email), ("Dirección", invoice.customer_address),
                                 ("Teléfono", invoice.customer_phone)) if v]
    if extra:
        ia = ET.SubElement(root, "infoAdicional")
        for k, v in extra:
            ET.SubElement(ia, "campoAdicional", nombre=k).text = v
    return ET.tostring(root, encoding="unicode")


def _rate_code(rate):
    return {Decimal("0"): "0", Decimal("12"): "2", Decimal("14"): "3", Decimal("15"): "4", Decimal("5"): "5"}.get(rate.normalize() if rate else Decimal("0"), "4")


DS = "http://www.w3.org/2000/09/xmldsig#"


def sign_for_testing(xml, secret):
    """Agrega un nodo ds:Signature de prueba.

    Lleva el resumen SHA-256 real del comprobante, pero el valor de la firma es un HMAC con
    un secreto del gimnasio: sirve para la demo, no tiene validez legal. En producción se
    firmaría en XAdES-BES con el certificado .p12 del contribuyente.
    """
    digest = base64.b64encode(hashlib.sha256(xml.encode()).digest()).decode()
    value = base64.b64encode(hmac.new(secret.encode(), digest.encode(), hashlib.sha256).digest()).decode()
    ET.register_namespace("ds", DS)
    root = ET.fromstring(xml)
    sig = ET.SubElement(root, f"{{{DS}}}Signature", Id="FirmaDePrueba")
    si = ET.SubElement(sig, f"{{{DS}}}SignedInfo")
    ET.SubElement(si, f"{{{DS}}}CanonicalizationMethod", Algorithm="http://www.w3.org/TR/2001/REC-xml-c14n-20010315")
    ET.SubElement(si, f"{{{DS}}}SignatureMethod", Algorithm="http://www.w3.org/2001/04/xmldsig-more#hmac-sha256")
    ref = ET.SubElement(si, f"{{{DS}}}Reference", URI="#comprobante")
    ET.SubElement(ref, f"{{{DS}}}DigestMethod", Algorithm="http://www.w3.org/2001/04/xmlenc#sha256")
    ET.SubElement(ref, f"{{{DS}}}DigestValue").text = digest
    ET.SubElement(sig, f"{{{DS}}}SignatureValue").text = value
    ki = ET.SubElement(sig, f"{{{DS}}}KeyInfo")
    ET.SubElement(ki, f"{{{DS}}}KeyName").text = "CERTIFICADO DE PRUEBA - SIN VALIDEZ TRIBUTARIA"
    return '<?xml version="1.0" encoding="UTF-8"?>\n' + ET.tostring(root, encoding="unicode")


def verify_test_signature(signed_xml, secret):
    root = ET.fromstring(signed_xml.split("\n", 1)[1] if signed_xml.startswith("<?xml") else signed_xml)
    sig = root.find(f"{{{DS}}}Signature")
    if sig is None:
        return False
    digest = sig.find(f".//{{{DS}}}DigestValue").text
    value = sig.find(f"{{{DS}}}SignatureValue").text
    root.remove(sig)
    real = base64.b64encode(hashlib.sha256(ET.tostring(root, encoding="unicode").encode()).digest()).decode()
    expected = base64.b64encode(hmac.new(secret.encode(), digest.encode(), hashlib.sha256).digest()).decode()
    return real == digest and hmac.compare_digest(value, expected)
