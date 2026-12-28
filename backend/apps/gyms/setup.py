"""Primeros pasos de un gimnasio nuevo: qué falta configurar para empezar a vender."""

from django.utils import timezone
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.access import HasPerm
from apps.core.models import AuditLog
from apps.core.tenancy import GymScopedMixin

from .models import GymMember


def checklist(gym):
    from apps.classes.models import GymClass
    from apps.invoicing.models import InvoiceSettings
    from apps.memberships.models import Plan

    branches = list(gym.branches.filter(is_active=True))
    inv = InvoiceSettings.objects.filter(gym=gym).first()
    staff = GymMember.objects.filter(gym=gym, is_active=True, role__in=GymMember.STAFF_ROLES).count()
    members = GymMember.objects.filter(gym=gym, is_active=True, role="member").count()
    steps = [
        ("profile", "Completa los datos del gimnasio", "Teléfono, dirección, horario y color de tu marca.", "/primeros-pasos",
         bool(gym.phone and gym.address and gym.opening_hours)),
        ("branches", "Revisa tus sedes", "Nombre y dirección de cada sede.", "/ajustes?tab=sedes",
         bool(branches) and all(b.address for b in branches) and not any(b.name == "Sede principal" for b in branches)),
        ("plans", "Ajusta tus planes y precios", "Te dejamos cuatro planes de ejemplo para que los adaptes.", "/membresias",
         AuditLog.objects.filter(gym=gym, action__in=["plan.create", "plan.update"]).exists()
         or Plan.objects.filter(gym=gym).count() > 4),
        ("classes", "Arma tu horario de clases", "Las clases grupales que los socios reservan desde la app.", "/clases",
         GymClass.objects.filter(gym=gym).exists()),
        ("team", "Suma a tu equipo", "Recepción y entrenadores, cada uno con su acceso.", "/equipo", staff > 1),
        ("members", "Trae a tus socios", "Impórtalos desde Excel o compárteles el código del gimnasio.", "/socios", members > 0),
        ("invoicing", "Configura la facturación", "RUC y punto de emisión, en ambiente de pruebas.", "/facturacion",
         bool(inv and inv.ruc)),
    ]
    items = [{"key": k, "title": t, "description": d, "to": to, "done": done} for k, t, d, to, done in steps]
    return {"steps": items, "done": sum(i["done"] for i in items), "total": len(items),
            "dismissed": gym.setup_dismissed_at is not None, "join_code": gym.join_code}


class SetupView(GymScopedMixin, APIView):
    permission_classes = [HasPerm("settings.manage")]

    def get(self, request):
        return Response(checklist(self.gym))

    def post(self, request):
        gym = self.gym
        gym.setup_dismissed_at = None if request.data.get("reopen") else timezone.now()
        gym.save(update_fields=["setup_dismissed_at"])
        return Response(checklist(gym))
