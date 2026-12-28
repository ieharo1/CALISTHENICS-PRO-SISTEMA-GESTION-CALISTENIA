from django.http import HttpResponse
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.access import HasPerm, has_perm
from apps.core.audit import audit, diff
from apps.core.permissions import IsGymMember
from apps.core.tenancy import GymScopedMixin
from apps.core.viewsets import GymReadOnlyViewSet
from apps.memberships.models import Payment
from apps.store.models import Order

from .models import Invoice
from .serializers import InvoiceCreateSerializer, InvoiceSerializer, InvoiceSettingsSerializer
from .services import check_settings, email_invoice, invoice_order, invoice_payment, settings_for, simulate_authorization


class InvoiceSettingsView(GymScopedMixin, APIView):
    permission_classes = [HasPerm("invoices.manage")]

    def get(self, request):
        cfg = settings_for(self.gym)
        return Response({**InvoiceSettingsSerializer(cfg).data, "problems": check_settings(cfg)})

    def put(self, request):
        cfg = settings_for(self.gym)
        s = InvoiceSettingsSerializer(cfg, data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        changes = diff(cfg, s.validated_data)
        cfg = s.save()
        audit(request, "invoicing.settings", "Cambió los datos de facturación electrónica", None, changes)
        return Response({**InvoiceSettingsSerializer(cfg).data, "problems": check_settings(cfg)})


class InvoiceViewSet(GymReadOnlyViewSet):
    model = Invoice
    serializer_class = InvoiceSerializer
    filterset_fields = ["status", "customer_id_type", "member"]
    search_fields = ["number", "customer_name", "customer_id", "access_key"]

    def get_permissions(self):
        if self.action in ("list", "retrieve", "xml"):
            return [IsGymMember()]
        return [HasPerm("invoices.manage")()]

    def get_base_queryset(self):
        qs = Invoice.objects.select_related("branch", "order", "payment", "gym__invoice_settings")
        if not has_perm(self.membership, "invoices.manage"):
            return qs.filter(member=self.membership).exclude(status=Invoice.Status.VOIDED)
        return self.filter_by_branch(qs, include_unassigned=True)

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx["with_xml"] = self.action == "retrieve"
        return ctx

    def create(self, request):
        s = InvoiceCreateSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = dict(s.validated_data)
        if d.get("order"):
            order = Order.objects.filter(gym=self.gym, pk=d.pop("order")).first()
            if order is None:
                return Response({"detail": "No encontramos esa venta."}, status=404)
            inv = invoice_order(order, d, by=request.user)
        else:
            payment = Payment.objects.filter(gym=self.gym, pk=d.pop("payment")).select_related("subscription__plan").first()
            if payment is None:
                return Response({"detail": "No encontramos ese pago."}, status=404)
            inv = invoice_payment(payment, d, by=request.user)
        inv = simulate_authorization(inv)
        audit(request, "invoice.create", f"Emitió la factura {inv.number} a {inv.customer_name} por {inv.total}", inv)
        email_invoice(inv)
        return Response(InvoiceSerializer(inv, context=self.get_serializer_context()).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def authorize(self, request, pk=None):
        inv = simulate_authorization(self.get_object())
        audit(request, "invoice.authorize", f"Envió a autorizar (simulado) la factura {inv.number}", inv)
        return Response(InvoiceSerializer(inv, context=self.get_serializer_context()).data)

    @action(detail=True, methods=["post"])
    def void(self, request, pk=None):
        inv = self.get_object()
        reason = (request.data.get("reason") or "").strip()
        if not reason:
            return Response({"reason": ["Escribe por qué anulas la factura."]}, status=400)
        if inv.status == Invoice.Status.VOIDED:
            return Response({"detail": "La factura ya estaba anulada."}, status=400)
        inv.void(reason)
        audit(request, "invoice.void", f"Anuló la factura {inv.number} ({reason})", inv)
        return Response(InvoiceSerializer(inv, context=self.get_serializer_context()).data)

    @action(detail=True, methods=["get"])
    def xml(self, request, pk=None):
        inv = self.get_object()
        resp = HttpResponse(inv.xml, content_type="application/xml; charset=utf-8")
        resp["Content-Disposition"] = f'attachment; filename="factura-{inv.number}.xml"'
        return resp

    @action(detail=False, methods=["get"])
    def prefill(self, request):
        """Datos del cliente sugeridos a partir del socio de la venta o del pago."""
        member = None
        if request.query_params.get("order"):
            o = Order.objects.filter(gym=self.gym, pk=request.query_params["order"]).select_related("member__user").first()
            member = o.member if o else None
        elif request.query_params.get("payment"):
            p = Payment.objects.filter(gym=self.gym, pk=request.query_params["payment"]).select_related("member__user").first()
            member = p.member if p else None
        if member is None:
            return Response({"customer_id_type": "07"})
        idn = (member.id_number or "").strip()
        id_type = "05" if len(idn) == 10 and idn.isdigit() else "04" if len(idn) == 13 and idn.isdigit() else "06" if idn else "05"
        return Response({"customer_id_type": id_type, "customer_id": idn, "customer_name": member.user.get_full_name(),
                         "customer_email": member.user.email, "customer_phone": member.user.phone or "",
                         "customer_address": getattr(member, "address", "") or ""})


