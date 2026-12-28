from datetime import timedelta
from decimal import Decimal

from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from apps.core.serializers import GymScopedPrimaryKeyField
from apps.gyms.models import Branch, GymMember

from .models import Payment, Plan, Subscription


class PlanSerializer(serializers.ModelSerializer):
    active_subscriptions = serializers.IntegerField(read_only=True, default=0)
    branch_ids = GymScopedPrimaryKeyField(source="branches", queryset=Branch.objects.all(), many=True, required=False)
    branch_names = serializers.SerializerMethodField()
    perks_list = serializers.SerializerMethodField()

    class Meta:
        model = Plan
        fields = [
            "id", "name", "description", "price", "duration_days", "visits_limit", "includes_classes", "color",
            "is_active", "order", "active_subscriptions", "branch_ids", "branch_names", "is_vip", "perks", "perks_list",
        ]

    def get_branch_names(self, obj):
        return [b.name for b in obj.branches.all()]

    def get_perks_list(self, obj):
        return [line.strip() for line in obj.perks.splitlines() if line.strip()]

    def validate_name(self, value):
        gym = self.context["gym"]
        qs = Plan.objects.filter(gym=gym, name__iexact=value)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("Ya existe un plan con ese nombre.")
        return value


class MemberMiniSerializer(serializers.ModelSerializer):
    name = serializers.CharField(source="user.get_full_name", read_only=True)
    initials = serializers.CharField(source="user.initials", read_only=True)

    class Meta:
        model = GymMember
        fields = ["id", "code", "name", "initials"]


class PaymentSerializer(serializers.ModelSerializer):
    member = MemberMiniSerializer(read_only=True)
    member_id = GymScopedPrimaryKeyField(source="member", queryset=GymMember.objects.all(), write_only=True)
    subscription_id = GymScopedPrimaryKeyField(
        source="subscription", queryset=Subscription.objects.all(), required=False, allow_null=True, write_only=True
    )
    method_display = serializers.CharField(source="get_method_display", read_only=True)
    plan_name = serializers.CharField(source="subscription.plan.name", read_only=True, default=None)

    class Meta:
        model = Payment
        fields = [
            "id", "member", "member_id", "subscription", "subscription_id", "plan_name", "amount", "method",
            "method_display", "paid_on", "reference", "notes", "created_at", "branch_name", "invoice",
        ]
        read_only_fields = ["subscription", "created_at"]

    branch_name = serializers.CharField(source="branch.name", read_only=True, default=None)
    invoice = serializers.SerializerMethodField()

    def get_invoice(self, obj):
        inv = getattr(obj, "invoice", None)
        if inv is None or inv.status == "voided":
            return None
        return {"id": inv.id, "number": inv.number, "status": inv.status}

    def validate(self, attrs):
        sub = attrs.get("subscription")
        if sub and sub.member_id != attrs["member"].id:
            raise serializers.ValidationError("La membresía no corresponde a ese socio.")
        return attrs


class InlinePaymentSerializer(serializers.Serializer):
    amount = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=Decimal("0.01"))
    method = serializers.ChoiceField(choices=Payment.Method.choices, default=Payment.Method.CASH)
    reference = serializers.CharField(max_length=80, required=False, allow_blank=True)


class SubscriptionSerializer(serializers.ModelSerializer):
    member = MemberMiniSerializer(read_only=True)
    member_id = GymScopedPrimaryKeyField(source="member", queryset=GymMember.objects.all(), write_only=True)
    plan = PlanSerializer(read_only=True)
    plan_id = GymScopedPrimaryKeyField(source="plan", queryset=Plan.objects.all(), write_only=True)
    start_date = serializers.DateField(required=False)
    end_date = serializers.DateField(required=False)
    price = serializers.DecimalField(max_digits=10, decimal_places=2, required=False)
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    total_due = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    amount_paid = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    balance = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    payment_status = serializers.CharField(read_only=True)
    days_left = serializers.IntegerField(read_only=True)
    is_current = serializers.BooleanField(read_only=True)
    visits_used = serializers.IntegerField(read_only=True)
    payment = InlinePaymentSerializer(write_only=True, required=False)

    class Meta:
        model = Subscription
        fields = [
            "id", "member", "member_id", "plan", "plan_id", "start_date", "end_date", "price", "discount",
            "visits_limit", "status", "status_display", "frozen_on", "notes", "total_due", "amount_paid", "balance",
            "payment_status", "days_left", "is_current", "visits_used", "payment", "created_at",
        ]
        read_only_fields = ["status", "frozen_on", "created_at", "visits_limit"]

    def validate(self, attrs):
        start = attrs.get("start_date") or (self.instance.start_date if self.instance else None)
        end = attrs.get("end_date") or (self.instance.end_date if self.instance else None)
        if start and end and end < start:
            raise serializers.ValidationError({"end_date": "La fecha de fin no puede ser anterior al inicio."})
        discount = attrs.get("discount")
        price = attrs.get("price", attrs["plan"].price if "plan" in attrs else (self.instance.price if self.instance else 0))
        if discount and discount > price:
            raise serializers.ValidationError({"discount": "El descuento no puede superar el precio."})
        return attrs

    @transaction.atomic
    def create(self, data):
        payment = data.pop("payment", None)
        plan = data["plan"]
        member = data["member"]
        if "start_date" not in data:
            # si ya tiene una membresía vigente, la nueva empieza al terminar esa
            last = member.subscriptions.filter(status=Subscription.Status.ACTIVE, end_date__gte=timezone.localdate()).order_by("-end_date").first()
            data["start_date"] = last.end_date + timedelta(days=1) if last else timezone.localdate()
        data.setdefault("end_date", data["start_date"] + timedelta(days=plan.duration_days - 1))
        data.setdefault("price", plan.price)
        data["visits_limit"] = plan.visits_limit
        sub = Subscription.objects.create(**data)
        if payment:
            request = self.context.get("request")
            Payment.objects.create(
                gym=sub.gym, member=member, subscription=sub, recorded_by=data.get("created_by"),
                branch=getattr(request, "branch", None) or member.home_branch, **payment
            )
        return sub
