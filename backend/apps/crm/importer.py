"""Importar socios desde Excel o CSV: vista previa con errores por fila y luego la carga en un solo paso."""

import csv
import io
import re
import unicodedata
from datetime import date, datetime, timedelta

from django.db import transaction
from django.http import HttpResponse
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.access import HasPerm
from apps.core.audit import audit
from apps.core.tenancy import GymScopedMixin
from apps.gyms.models import Branch, GymMember
from apps.invoicing.sri import valid_cedula
from apps.memberships.models import Payment, Plan, Subscription
from apps.users.models import User

MAX_ROWS = 2000
MAX_BYTES = 5 * 1024 * 1024
COLUMNS = ["nombre", "apellido", "correo", "telefono", "cedula", "nacimiento", "genero", "sede", "plan", "inicio", "fin", "pagado", "notas"]
ALIASES = {
    "nombre": ["nombre", "nombres", "first name", "name"],
    "apellido": ["apellido", "apellidos", "last name"],
    "correo": ["correo", "email", "e-mail", "mail", "correo electronico"],
    "telefono": ["telefono", "celular", "movil", "phone", "whatsapp"],
    "cedula": ["cedula", "documento", "identificacion", "dni", "ci"],
    "nacimiento": ["nacimiento", "fecha de nacimiento", "fecha nacimiento", "cumpleanos", "birth date"],
    "genero": ["genero", "sexo", "gender"],
    "sede": ["sede", "sucursal", "branch"],
    "plan": ["plan", "membresia"],
    "inicio": ["inicio", "desde", "fecha inicio", "fecha de inicio"],
    "fin": ["fin", "hasta", "vence", "vencimiento", "fecha fin", "fecha de fin"],
    "pagado": ["pagado", "pago", "pagada"],
    "notas": ["notas", "observaciones", "comentarios"],
}
GENDERS = {"m": "male", "masculino": "male", "hombre": "male", "h": "male", "f": "female", "femenino": "female", "mujer": "female"}


def _norm(text):
    text = unicodedata.normalize("NFKD", str(text or "")).encode("ascii", "ignore").decode().lower().strip()
    return re.sub(r"\s+", " ", text.replace("_", " "))


def _header_map(headers):
    out = {}
    for i, h in enumerate(headers):
        key = _norm(h)
        for col, names in ALIASES.items():
            if key in names and col not in out:
                out[col] = i
    return out


def _date(value):
    if value in (None, ""):
        return None
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    text = str(value).strip()
    for fmt in ("%d/%m/%Y", "%Y-%m-%d", "%d-%m-%Y", "%d/%m/%y"):
        try:
            return datetime.strptime(text, fmt).date()
        except ValueError:
            pass
    raise ValueError(f"No entiendo la fecha «{text}». Usa DD/MM/AAAA.")


def read_rows(upload):
    name = (upload.name or "").lower()
    if upload.size > MAX_BYTES:
        raise ValueError("El archivo pesa más de 5 MB.")
    if name.endswith((".xlsx", ".xlsm")):
        from openpyxl import load_workbook

        try:
            wb = load_workbook(upload, read_only=True, data_only=True)
        except Exception:
            raise ValueError("No pudimos abrir ese Excel. Guárdalo como .xlsx o CSV.")
        rows = [list(r) for r in wb.active.iter_rows(values_only=True)]
    elif name.endswith((".csv", ".txt")):
        raw = upload.read()
        for enc in ("utf-8-sig", "latin-1"):
            try:
                text = raw.decode(enc)
                break
            except UnicodeDecodeError:
                continue
        dialect = csv.Sniffer().sniff(text[:2048], delimiters=",;\t") if text.strip() else csv.excel
        rows = list(csv.reader(io.StringIO(text), dialect))
    else:
        raise ValueError("Sube un archivo .xlsx o .csv.")
    rows = [r for r in rows if any(str(c or "").strip() for c in r)]
    if not rows:
        raise ValueError("El archivo está vacío.")
    if len(rows) - 1 > MAX_ROWS:
        raise ValueError(f"Máximo {MAX_ROWS} socios por archivo.")
    return rows[0], rows[1:]


def parse(gym, headers, rows):
    cols = _header_map(headers)
    if "nombre" not in cols:
        raise ValueError("No encontramos la columna «nombre». Descarga la plantilla para ver el formato.")
    plans = {_norm(p.name): p for p in Plan.objects.filter(gym=gym)}
    branches = {_norm(b.name): b for b in Branch.objects.filter(gym=gym)}
    existing_emails = {e.lower() for e in GymMember.objects.filter(gym=gym).values_list("user__email", flat=True)}
    existing_ids = set(GymMember.objects.filter(gym=gym).exclude(id_number="").values_list("id_number", flat=True))
    seen_emails, seen_ids, out = set(), set(), []
    for n, raw in enumerate(rows, start=2):
        def get(c, raw=raw):
            if c not in cols or cols[c] >= len(raw) or raw[cols[c]] is None:
                return ""
            v = raw[cols[c]]
            if isinstance(v, float) and v.is_integer():
                v = int(v)
            if isinstance(v, (date, datetime)):
                return v.strftime("%d/%m/%Y")
            return str(v).strip()

        item = {"row": n, "errors": [], "warnings": []}
        item["first_name"] = get("nombre")
        item["last_name"] = get("apellido")
        if item["first_name"] and not item["last_name"] and " " in item["first_name"]:
            item["first_name"], item["last_name"] = item["first_name"].split(" ", 1)
        if not item["first_name"]:
            item["errors"].append("Falta el nombre.")
        email = get("correo").lower()
        if email and not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email):
            item["errors"].append(f"El correo «{email}» no es válido.")
        elif email in existing_emails:
            item["errors"].append("Ya hay un socio con ese correo.")
        elif email in seen_emails:
            item["errors"].append("El correo está repetido en el archivo.")
        seen_emails.add(email) if email else None
        item["email"] = email
        phone = re.sub(r"[^\d+]", "", get("telefono"))
        item["phone"] = phone
        ced = re.sub(r"\D", "", get("cedula"))
        if ced and len(ced) == 9:
            ced = "0" + ced  # Excel se come el cero inicial
        if ced:
            if ced in existing_ids:
                item["errors"].append("Ya hay un socio con esa cédula.")
            elif ced in seen_ids:
                item["errors"].append("La cédula está repetida en el archivo.")
            elif len(ced) == 10 and not valid_cedula(ced):
                item["warnings"].append("La cédula no pasa la verificación; revisa que esté bien escrita.")
            seen_ids.add(ced)
        item["id_number"] = ced
        try:
            item["birth_date"] = _date(get("nacimiento"))
        except ValueError as exc:
            item["errors"].append(str(exc))
            item["birth_date"] = None
        item["gender"] = GENDERS.get(_norm(get("genero")), "")
        sede = get("sede")
        branch = branches.get(_norm(sede)) if sede else None
        if sede and branch is None:
            item["errors"].append(f"No hay una sede llamada «{sede}».")
        item["branch"] = branch
        plan_name = get("plan")
        plan = plans.get(_norm(plan_name)) if plan_name else None
        if plan_name and plan is None:
            item["errors"].append(f"No hay un plan llamado «{plan_name}».")
        item["plan"] = plan
        try:
            start = _date(get("inicio"))
            end = _date(get("fin"))
        except ValueError as exc:
            item["errors"].append(str(exc))
            start = end = None
        if plan and not start:
            item["errors"].append("Falta la fecha de inicio del plan.")
        if plan and start and not end:
            end = start + timedelta(days=plan.duration_days - 1)
        if start and end and end < start:
            item["errors"].append("La fecha de fin es anterior al inicio.")
        if (start or end) and not plan:
            item["errors"].append("Pusiste fechas pero no el plan.")
        item["start"], item["end"] = start, end
        item["paid"] = _norm(get("pagado")) not in ("no", "n", "0", "false", "pendiente")
        item["notes"] = get("notas")[:500]
        out.append(item)
    return out


def _public(item):
    return {"row": item["row"], "name": f"{item['first_name']} {item['last_name']}".strip(), "email": item["email"],
            "phone": item["phone"], "id_number": item["id_number"], "branch": item["branch"].name if item["branch"] else None,
            "plan": item["plan"].name if item["plan"] else None, "start": item["start"], "end": item["end"],
            "paid": item["paid"], "errors": item["errors"], "warnings": item["warnings"]}


class ImportMembersView(GymScopedMixin, APIView):
    permission_classes = [HasPerm("members.edit")]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        upload = request.FILES.get("file")
        if not upload:
            return Response({"error": True, "message": "Sube un archivo .xlsx o .csv."}, status=400)
        try:
            headers, rows = read_rows(upload)
            items = parse(self.gym, headers, rows)
        except ValueError as exc:
            return Response({"error": True, "message": str(exc)}, status=400)
        valid = [i for i in items if not i["errors"]]
        preview = {"total": len(items), "valid": len(valid), "invalid": len(items) - len(valid),
                   "with_plan": sum(1 for i in valid if i["plan"]), "rows": [_public(i) for i in items]}
        if str(request.data.get("commit")) not in ("1", "true"):
            return Response(preview)
        if not valid:
            return Response({"error": True, "message": "No hay filas válidas para importar."}, status=400)
        skip_invalid = str(request.data.get("skip_invalid")) in ("1", "true")
        if preview["invalid"] and not skip_invalid:
            return Response({"error": True, "message": "Corrige las filas con error o elige importar solo las válidas."}, status=400)
        created = self._create(valid)
        audit(request, "member.import", f"Importó {created} socio(s) desde {upload.name}", None)
        return Response({**preview, "created": created}, status=201)

    @transaction.atomic
    def _create(self, items):
        import uuid

        default_branch = self.branch or Branch.objects.filter(gym=self.gym, is_main=True).first()
        for i in items:
            user = User.objects.create_user(
                email=i["email"] or f"socio-{uuid.uuid4().hex[:12]}@sin-correo.local", password=None,
                first_name=i["first_name"], last_name=i["last_name"], phone=i["phone"])
            m = GymMember.objects.create(gym=self.gym, user=user, role="member", id_number=i["id_number"], birth_date=i["birth_date"],
                                         gender=i["gender"], home_branch=i["branch"] or default_branch, notes=i["notes"],
                                         joined_on=i["start"] or date.today())
            if i["plan"]:
                sub = Subscription.objects.create(gym=self.gym, member=m, plan=i["plan"], start_date=i["start"], end_date=i["end"],
                                                  price=i["plan"].price, visits_limit=i["plan"].visits_limit,
                                                  notes="Importado de otro sistema", created_by=self.request.user)
                if i["paid"] and i["plan"].price > 0:
                    Payment.objects.create(gym=self.gym, member=m, subscription=sub, amount=i["plan"].price, method="other",
                                           paid_on=i["start"], branch=m.home_branch, notes="Importado de otro sistema",
                                           recorded_by=self.request.user)
        return len(items)


class ImportTemplateView(GymScopedMixin, APIView):
    permission_classes = [HasPerm("members.edit")]

    def get(self, request):
        plan = Plan.objects.filter(gym=self.gym, is_active=True).first()
        branch = Branch.objects.filter(gym=self.gym, is_main=True).first()
        buf = io.StringIO()
        w = csv.writer(buf)
        w.writerow(COLUMNS)
        w.writerow(["Andrea", "Salazar", "andrea@correo.com", "0991234567", "", "14/02/1995", "F",
                    branch.name if branch else "", plan.name if plan else "", "01/12/2026", "", "sí", ""])
        resp = HttpResponse("\ufeff" + buf.getvalue(), content_type="text/csv; charset=utf-8")
        resp["Content-Disposition"] = 'attachment; filename="plantilla-socios.csv"'
        return resp
