"""Avisos, reportes, historial de cambios y pase QR."""

import csv
from datetime import date, timedelta

from django.core import signing
from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncDate
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import generics, serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.access import HasPerm, has_perm
from apps.core.models import AuditLog
from apps.core.permissions import IsGymMember
from apps.core.tenancy import GymScopedMixin
from apps.memberships.selectors import annotate_membership_status, current_subscription, latest_subscription

from .models import GymMember

QR_SALT = "calipro-checkin"
QR_MAX_AGE = 120  # segundos: el pase se renueva solo en la app


def make_pass_token(member):
    return signing.TimestampSigner(salt=QR_SALT).sign(f"{member.gym_id}:{member.id}")


def read_pass_token(token, gym):
    """Devuelve el GymMember del pase o lanza ValueError con el motivo."""
    try:
        raw = signing.TimestampSigner(salt=QR_SALT).unsign(token.strip(), max_age=QR_MAX_AGE)
    except signing.SignatureExpired:
        raise ValueError("El código QR venció. Pide al socio que lo abra de nuevo.")
    except signing.BadSignature:
        raise ValueError("Ese código QR no es de Calisthenics Pro.")
    gym_id, member_id = raw.split(":")
    if int(gym_id) != gym.id:
        raise ValueError("Ese código QR es de otro gimnasio.")
    member = GymMember.objects.filter(gym=gym, pk=int(member_id)).select_related("user", "gym").first()
    if member is None:
        raise ValueError("No encontramos a esa persona.")
    return member


class MemberPassView(GymScopedMixin, APIView):
    """Pase de entrada del socio: un QR que cambia cada pocos minutos."""

    permission_classes = [IsGymMember]

    def get(self, request):
        m = self.membership
        sub = current_subscription(m)
        return Response({
            "token": make_pass_token(m),
            "expires_in": QR_MAX_AGE,
            "code": m.code,
            "name": m.user.get_full_name(),
            "gym": m.gym.name,
            "branch": m.home_branch.name if m.home_branch else None,
            "plan": sub.plan.name if sub else None,
            "valid_until": sub.end_date if sub else None,
            "is_vip": bool(sub and sub.plan.is_vip),
        })


def _alert(kind, tone, title, text, link=None, count=None):
    return {"kind": kind, "tone": tone, "title": title, "text": text, "link": link, "count": count}


class AlertsView(GymScopedMixin, APIView):
    """Avisos del día para el equipo o para el socio."""

    permission_classes = [IsGymMember]

    def get(self, request):
        today = timezone.localdate()
        gym = self.gym
        alerts = []
        if self.membership.is_staff:
            members = self.filter_by_branch(
                GymMember.objects.filter(gym=gym, role="member", is_active=True), "home_branch", include_unassigned=self.branch is None
            )
            ann = annotate_membership_status(members, notice_days=gym.expiring_notice_days)
            expiring = ann.filter(membership_status="expiring").count()
            if expiring:
                alerts.append(_alert("expiring", "amber", f"{expiring} membresías vencen pronto",
                                     f"En los próximos {gym.expiring_notice_days} días. Buen momento para ofrecer la renovación.",
                                     "/socios?status=expiring", expiring))
            expired = ann.filter(membership_status="expired", membership_end__gte=today - timedelta(days=7)).count()
            if expired:
                alerts.append(_alert("expired", "red", f"{expired} membresías vencieron esta semana",
                                     "Escríbeles antes de que se enfríen.", "/socios?status=expired", expired))
            birthdays = members.filter(birth_date__month=today.month, birth_date__day=today.day).select_related("user")
            for b in birthdays[:5]:
                alerts.append(_alert("birthday", "brand", f"Hoy cumple años {b.user.get_full_name()}",
                                     "Un saludo en recepción suma mucho.", f"/socios/{b.id}"))
            new_today = members.filter(joined_on=today).count()
            if new_today:
                alerts.append(_alert("new", "green", f"{new_today} socios nuevos hoy", "Dales la bienvenida.", "/socios", new_today))
            if has_perm(self.membership, "store.manage"):
                from apps.store.services import low_stock

                low = len(low_stock(gym, self.branch))
                if low:
                    alerts.append(_alert("stock", "amber", f"{low} productos con poco stock", "Revisa el inventario de la tienda.", "/tienda/inventario?low=1", low))
            if has_perm(self.membership, "store.sell"):
                from apps.store.models import Order

                pending = self.filter_by_branch(Order.objects.filter(gym=gym, status="pending")).count()
                if pending:
                    alerts.append(_alert("order", "brand", f"{pending} pedidos de la app por entregar", "Los socios los retiran y pagan en recepción.", "/tienda/ventas?status=pending", pending))
        else:
            m = self.membership
            sub = current_subscription(m) or latest_subscription(m)
            if sub is None:
                alerts.append(_alert("membership", "red", "No tienes membresía activa", "Acércate a recepción para activarla.", "/mi-membresia"))
            else:
                left = (sub.end_date - today).days
                if left < 0:
                    alerts.append(_alert("membership", "red", "Tu membresía venció", f"Venció hace {-left} días. Renuévala en recepción.", "/mi-membresia"))
                elif left <= gym.expiring_notice_days:
                    alerts.append(_alert("membership", "amber", f"Tu membresía vence en {left} días", "Renuévala para no perder tu racha.", "/mi-membresia"))
            for bk in m.bookings.filter(date=today, status="booked").select_related("gym_class"):
                alerts.append(_alert("class", "blue", f"Hoy tienes {bk.gym_class.name}", f"A las {bk.gym_class.start_time.strftime('%H:%M')}.", "/mis-clases"))
        return Response({"count": len(alerts), "results": alerts})


def _range(request):
    today = timezone.localdate()
    try:
        start = date.fromisoformat(request.query_params.get("from")) if request.query_params.get("from") else today.replace(day=1)
        end = date.fromisoformat(request.query_params.get("to")) if request.query_params.get("to") else today
    except ValueError:
        start, end = today.replace(day=1), today
    if end < start:
        start, end = end, start
    return start, end


class ReportsView(GymScopedMixin, APIView):
    """Reporte por rango de fechas y sede: ingresos, asistencia, altas y clases."""

    permission_classes = [HasPerm("reports.view")]

    def get(self, request):
        from apps.attendance.models import CheckIn
        from apps.classes.models import ClassBooking
        from apps.memberships.models import Payment, Subscription

        gym = self.gym
        start, end = _range(request)
        days = (end - start).days + 1
        inc = self.branch is None
        checkins = self.filter_by_branch(CheckIn.objects.filter(gym=gym, checked_in_at__date__range=(start, end)), include_unassigned=inc)
        by_day = {r["d"]: r["n"] for r in checkins.annotate(d=TruncDate("checked_in_at")).values("d").annotate(n=Count("id"))}
        members = self.filter_by_branch(GymMember.objects.filter(gym=gym, role="member"), "home_branch", include_unassigned=inc)
        subs = self.filter_by_branch(Subscription.objects.filter(gym=gym, created_at__date__range=(start, end)), "member__home_branch", include_unassigned=inc)
        bookings = self.filter_by_branch(
            ClassBooking.objects.filter(gym=gym, date__range=(start, end)).exclude(status="cancelled"), "gym_class__branch", include_unassigned=True
        )
        data = {
            "from": start, "to": end,
            "attendance": {
                "total": checkins.count(),
                "unique": checkins.values("member").distinct().count(),
                "daily_avg": round(checkins.count() / days, 1),
                "series": [{"date": (start + timedelta(days=i)).isoformat(), "count": by_day.get(start + timedelta(days=i), 0)} for i in range(min(days, 370))],
                "by_branch": list(checkins.values("branch__name").annotate(n=Count("id")).order_by("-n")),
                "forced": checkins.filter(forced=True).count(),
            },
            "members": {
                "new": members.filter(joined_on__range=(start, end)).count(),
                "subscriptions_sold": subs.count(),
                "renewals": subs.filter(member__subscriptions__created_at__date__lt=start).distinct().count(),
            },
            "classes": [
                {"name": r["gym_class__name"], "bookings": r["n"], "attended": r["att"]}
                for r in bookings.values("gym_class__name").annotate(n=Count("id"), att=Count("id", filter=Q(status="attended"))).order_by("-n")[:8]
            ],
        }
        if has_perm(self.membership, "revenue.view"):
            pays = self.filter_by_branch(Payment.objects.filter(gym=gym, paid_on__range=(start, end)), include_unassigned=inc)
            pday = {r["paid_on"]: float(r["t"]) for r in pays.values("paid_on").annotate(t=Sum("amount"))}
            data["revenue"] = {
                "total": float(pays.aggregate(t=Sum("amount"))["t"] or 0),
                "count": pays.count(),
                "series": [{"date": (start + timedelta(days=i)).isoformat(), "total": pday.get(start + timedelta(days=i), 0)} for i in range(min(days, 370))],
                "by_method": [{"method": r["method"], "total": float(r["t"])} for r in pays.values("method").annotate(t=Sum("amount")).order_by("-t")],
                "by_plan": [{"plan": r["subscription__plan__name"] or "Otros", "total": float(r["t"])} for r in pays.values("subscription__plan__name").annotate(t=Sum("amount")).order_by("-t")],
                "by_branch": [{"branch": r["branch__name"] or "Sin sede", "total": float(r["t"])} for r in pays.values("branch__name").annotate(t=Sum("amount")).order_by("-t")],
            }
            from apps.store.models import Order

            orders = self.filter_by_branch(Order.objects.filter(gym=gym, status="paid", paid_at__date__range=(start, end)))
            data["store"] = {"total": float(orders.aggregate(t=Sum("total"))["t"] or 0), "orders": orders.count()}
        return Response(data)


class ReportExportView(GymScopedMixin, APIView):
    """CSV de pagos, entradas o membresías vendidas en un rango."""

    permission_classes = [HasPerm("reports.view")]

    def get(self, request):
        from apps.attendance.models import CheckIn
        from apps.memberships.models import Payment, Subscription

        kind = request.query_params.get("kind", "checkins")
        start, end = _range(request)
        inc = self.branch is None
        response = HttpResponse(content_type="text/csv; charset=utf-8")
        response["Content-Disposition"] = f'attachment; filename="{kind}-{start}-{end}.csv"'
        response.write("\ufeff")
        w = csv.writer(response)
        if kind == "payments":
            if not has_perm(self.membership, "revenue.view"):
                return Response({"error": True, "message": "Tu rol no puede ver ingresos."}, status=403)
            w.writerow(["Fecha", "Socio", "Código", "Plan", "Sede", "Forma de pago", "Referencia", "Monto"])
            qs = self.filter_by_branch(Payment.objects.filter(gym=self.gym, paid_on__range=(start, end)), include_unassigned=inc)
            for p in qs.select_related("member__user", "subscription__plan", "branch").order_by("paid_on"):
                w.writerow([p.paid_on, p.member.user.get_full_name(), p.member.code, p.subscription.plan.name if p.subscription else "",
                            p.branch.name if p.branch else "", p.get_method_display(), p.reference, p.amount])
        elif kind == "orders":
            if not has_perm(self.membership, "revenue.view"):
                return Response({"error": True, "message": "Tu rol no puede ver ingresos."}, status=403)
            from apps.store.models import OrderItem

            w.writerow(["Fecha", "Venta", "Cliente", "Sede", "Producto", "Cantidad", "Precio", "Descuento", "IVA", "Total", "Forma de pago"])
            qs = self.filter_by_branch(OrderItem.objects.filter(order__gym=self.gym, order__status="paid", order__paid_at__date__range=(start, end)), "order__branch")
            for i in qs.select_related("order__branch").order_by("order__paid_at"):
                o = i.order
                w.writerow([timezone.localtime(o.paid_at).date(), o.number, o.customer_name, o.branch.name, i.name, i.quantity, i.unit_price,
                            i.discount, i.tax, i.total, o.get_method_display()])
        elif kind == "subscriptions":
            w.writerow(["Vendida", "Socio", "Código", "Plan", "Inicio", "Fin", "Precio", "Descuento", "Estado"])
            qs = self.filter_by_branch(Subscription.objects.filter(gym=self.gym, created_at__date__range=(start, end)), "member__home_branch", include_unassigned=inc)
            for s in qs.select_related("member__user", "plan").order_by("created_at"):
                w.writerow([timezone.localtime(s.created_at).date(), s.member.user.get_full_name(), s.member.code, s.plan.name,
                            s.start_date, s.end_date, s.price, s.discount, s.get_status_display()])
        else:
            w.writerow(["Fecha", "Hora", "Socio", "Código", "Sede", "Origen", "Sin membresía", "Registró"])
            qs = self.filter_by_branch(CheckIn.objects.filter(gym=self.gym, checked_in_at__date__range=(start, end)), include_unassigned=inc)
            for c in qs.select_related("member__user", "branch", "recorded_by").order_by("checked_in_at"):
                t = timezone.localtime(c.checked_in_at)
                w.writerow([t.date(), t.strftime("%H:%M"), c.member.user.get_full_name(), c.member.code, c.branch.name if c.branch else "",
                            c.get_source_display(), "Sí" if c.forced else "", c.recorded_by.get_full_name() if c.recorded_by else ""])
        return response


class AuditLogSerializer(serializers.ModelSerializer):
    actor = serializers.SerializerMethodField()
    branch = serializers.CharField(source="branch.name", default=None, read_only=True)

    class Meta:
        model = AuditLog
        fields = ["id", "action", "summary", "target_type", "target_id", "changes", "actor", "branch", "created_at"]

    def get_actor(self, obj):
        return {"name": obj.actor.get_full_name(), "initials": obj.actor.initials} if obj.actor else None


class AuditLogView(GymScopedMixin, generics.ListAPIView):
    permission_classes = [HasPerm("audit.view")]
    serializer_class = AuditLogSerializer

    def get_queryset(self):
        qs = AuditLog.objects.filter(gym=self.gym).select_related("actor", "branch")
        p = self.request.query_params
        if p.get("action"):
            qs = qs.filter(action__startswith=p["action"])
        if p.get("search"):
            qs = qs.filter(Q(summary__icontains=p["search"]) | Q(actor__first_name__icontains=p["search"]))
        if p.get("target_type") and p.get("target_id"):
            qs = qs.filter(target_type=p["target_type"], target_id=p["target_id"])
        return self.filter_by_branch(qs, include_unassigned=True)
