from datetime import timedelta

from django.db.models import Count, Q, Sum
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.core.access import HasPerm, has_perm
from apps.core.audit import audit, diff
from apps.core.permissions import IsGymMember
from apps.core.viewsets import GymModelViewSet

from .models import Payment, Plan, Subscription
from .serializers import PaymentSerializer, PlanSerializer, SubscriptionSerializer


class PlanViewSet(GymModelViewSet):
    model = Plan
    serializer_class = PlanSerializer
    permission_classes = [HasPerm("plans.manage", read_for_members=True)]
    search_fields = ["name"]
    pagination_class = None

    def get_base_queryset(self):
        today = timezone.localdate()
        qs = Plan.objects.annotate(
            active_subscriptions=Count(
                "subscriptions",
                filter=Q(subscriptions__status="active", subscriptions__end_date__gte=today),
            )
        ).order_by("order", "price").prefetch_related("branches")
        if not self.is_staff_role:
            qs = qs.filter(is_active=True)
        return qs

    def perform_create(self, serializer):
        plan = serializer.save(gym=self.gym)
        audit(self.request, "plan.create", f"Creó el plan {plan.name} a {plan.price}", plan)

    def perform_update(self, serializer):
        changes = diff(serializer.instance, serializer.validated_data)
        plan = serializer.save()
        audit(self.request, "plan.update", f"Editó el plan {plan.name}", plan, changes)

    def destroy(self, request, *args, **kwargs):
        plan = self.get_object()
        if plan.subscriptions.exists():
            plan.is_active = False
            plan.save(update_fields=["is_active"])
            return Response({"message": "El plan tiene ventas, así que lo retiramos de la venta en lugar de borrarlo."})
        return super().destroy(request, *args, **kwargs)


class SubscriptionViewSet(GymModelViewSet):
    """Membresías vendidas. Los socios solo ven las suyas."""

    model = Subscription
    serializer_class = SubscriptionSerializer
    filterset_fields = ["status", "member", "plan"]
    ordering_fields = ["end_date", "start_date", "created_at"]
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [IsGymMember()]
        return [HasPerm("memberships.sell")()]

    def get_base_queryset(self):
        qs = Subscription.objects.select_related("member__user", "plan").annotate(_paid=Sum("payments__amount")).order_by("-end_date", "-id")
        if not self.is_staff_role:
            qs = qs.filter(member=self.membership)
        elif not self.request.query_params.get("member"):
            qs = self.filter_by_branch(qs, "member__home_branch", include_unassigned=self.branch is None)
        return qs

    def perform_create(self, serializer):
        sub = serializer.save(gym=self.gym, created_by=self.request.user)
        audit(self.request, "subscription.create", f"Vendió {sub.plan.name} a {sub.member.user.get_full_name()} por {sub.total_due}", sub)

    def destroy(self, request, *args, **kwargs):
        sub = self.get_object()
        sub.status = Subscription.Status.CANCELLED
        sub.save(update_fields=["status", "updated_at"])
        audit(request, "subscription.cancel", f"Anuló la membresía {sub.plan.name} de {sub.member.user.get_full_name()}", sub)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["post"])
    def freeze(self, request, pk=None):
        sub = self.get_object()
        if sub.status != Subscription.Status.ACTIVE:
            return Response({"error": True, "message": "Solo se puede congelar una membresía activa."}, status=400)
        sub.status = Subscription.Status.FROZEN
        sub.frozen_on = timezone.localdate()
        sub.save(update_fields=["status", "frozen_on", "updated_at"])
        audit(request, "subscription.freeze", f"Congeló la membresía de {sub.member.user.get_full_name()}", sub)
        return Response(self.get_serializer(sub).data)

    @action(detail=True, methods=["post"])
    def unfreeze(self, request, pk=None):
        """Reactiva y alarga el fin tantos días como estuvo congelada."""
        sub = self.get_object()
        if sub.status != Subscription.Status.FROZEN:
            return Response({"error": True, "message": "La membresía no está congelada."}, status=400)
        days = (timezone.localdate() - (sub.frozen_on or timezone.localdate())).days
        sub.end_date = sub.end_date + timedelta(days=days)
        sub.status = Subscription.Status.ACTIVE
        sub.frozen_on = None
        sub.save(update_fields=["status", "frozen_on", "end_date", "updated_at"])
        audit(request, "subscription.unfreeze", f"Reactivó la membresía de {sub.member.user.get_full_name()} (+{days} días)", sub)
        return Response(self.get_serializer(sub).data)


class PaymentViewSet(GymModelViewSet):
    model = Payment
    serializer_class = PaymentSerializer
    filterset_fields = ["member", "method", "subscription"]
    search_fields = ["member__user__first_name", "member__user__last_name", "reference", "member__code"]
    ordering_fields = ["paid_on", "amount"]
    http_method_names = ["get", "post", "delete", "head", "options"]

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [IsGymMember()]
        if self.action == "destroy":
            return [HasPerm("revenue.view")()]
        return [HasPerm("payments.record")()]

    def get_base_queryset(self):
        qs = Payment.objects.select_related("member__user", "subscription__plan", "branch", "invoice")
        if not self.is_staff_role:
            return qs.filter(member=self.membership)
        if not has_perm(self.membership, "payments.view"):
            return qs.none()
        if not self.request.query_params.get("member"):
            qs = self.filter_by_branch(qs, include_unassigned=self.branch is None)
        params = self.request.query_params
        if params.get("from"):
            qs = qs.filter(paid_on__gte=params["from"])
        if params.get("to"):
            qs = qs.filter(paid_on__lte=params["to"])
        return qs

    def perform_create(self, serializer):
        member = serializer.validated_data["member"]
        pay = serializer.save(gym=self.gym, recorded_by=self.request.user, branch=self.branch or member.home_branch)
        audit(self.request, "payment.create", f"Registró un pago de {pay.amount} de {member.user.get_full_name()}", pay)

    def perform_destroy(self, instance):
        audit(self.request, "payment.delete", f"Borró un pago de {instance.amount} de {instance.member.user.get_full_name()}", instance)
        instance.delete()

    @action(detail=False, methods=["get"])
    def summary(self, request):
        qs = self.filter_queryset(self.get_queryset())
        total = qs.aggregate(t=Sum("amount"))["t"] or 0
        by_method = list(qs.values("method").annotate(total=Sum("amount"), n=Count("id")).order_by("-total"))
        return Response({"total": float(total), "count": qs.count(), "by_method": [
            {"method": r["method"], "label": dict(Payment.Method.choices)[r["method"]], "total": float(r["total"]), "count": r["n"]}
            for r in by_method
        ]})
