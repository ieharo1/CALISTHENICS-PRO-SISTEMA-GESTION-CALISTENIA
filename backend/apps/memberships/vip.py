"""Beneficios VIP: resumen para el socio y pases de invitado."""

from datetime import timedelta

from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.access import HasPerm
from apps.core.audit import audit
from apps.core.permissions import IsGymMember
from apps.core.tenancy import GymScopedMixin

from .models import GuestPass
from .selectors import current_subscription


class GuestPassSerializer(serializers.ModelSerializer):
    host = serializers.CharField(source="member.user.get_full_name", read_only=True)
    used_branch_name = serializers.CharField(source="used_branch.name", read_only=True, default=None)

    class Meta:
        model = GuestPass
        fields = ["id", "guest_name", "guest_id_number", "date", "code", "used_at", "used_branch_name", "host", "created_at"]
        read_only_fields = ["id", "code", "used_at", "created_at"]

    def validate_date(self, value):
        today = timezone.localdate()
        if value < today or value > today + timedelta(days=30):
            raise serializers.ValidationError("Elige un día entre hoy y los próximos 30 días.")
        return value


def _vip_sub(member):
    sub = current_subscription(member)
    return sub if sub and sub.plan.is_vip else None


def _used_this_month(member):
    today = timezone.localdate()
    return GuestPass.objects.filter(member=member, date__year=today.year, date__month=today.month).count()


class VipView(GymScopedMixin, APIView):
    permission_classes = [IsGymMember]

    def get(self, request):
        m, gym = self.membership, self.gym
        sub = _vip_sub(m)
        from apps.store.models import Product

        vip_plans = gym.plans.filter(is_vip=True, is_active=True)
        return Response({
            "is_vip": bool(sub),
            "plan": {"name": sub.plan.name, "end_date": sub.end_date, "perks": [p.strip() for p in sub.plan.perks.splitlines() if p.strip()]} if sub else None,
            "store_discount": float(gym.vip_store_discount or 0),
            "guest_passes": {"allowance": gym.vip_guest_passes, "used": _used_this_month(m) if sub else 0},
            "passes": GuestPassSerializer(GuestPass.objects.filter(member=m)[:10], many=True).data,
            "vip_products": Product.objects.filter(gym=gym, is_active=True, vip_only=True).count(),
            "upgrade": [{"id": p.id, "name": p.name, "price": str(p.price), "duration_days": p.duration_days,
                         "perks": [x.strip() for x in p.perks.splitlines() if x.strip()]} for p in vip_plans] if not sub else [],
        })


class GuestPassCreateView(GymScopedMixin, APIView):
    permission_classes = [IsGymMember]

    def post(self, request):
        m = self.membership
        if not _vip_sub(m):
            raise PermissionDenied("Los pases de invitado son un beneficio de los planes VIP.")
        if _used_this_month(m) >= self.gym.vip_guest_passes:
            raise ValidationError({"detail": f"Ya usaste tus {self.gym.vip_guest_passes} pases de este mes."})
        s = GuestPassSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        gp = s.save(gym=self.gym, member=m)
        return Response(GuestPassSerializer(gp).data, status=status.HTTP_201_CREATED)

    def delete(self, request, pk=None):
        gp = GuestPass.objects.filter(gym=self.gym, member=self.membership, pk=pk, used_at__isnull=True).first()
        if gp is None:
            return Response({"detail": "No encontramos ese pase o ya se usó."}, status=404)
        gp.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class GuestPassRedeemView(GymScopedMixin, APIView):
    """Recepción valida el pase del invitado y lo marca como usado."""

    permission_classes = [HasPerm("checkin.desk")]

    def post(self, request):
        code = (request.data.get("code") or "").strip().upper()
        gp = GuestPass.objects.filter(gym=self.gym, code=code).select_related("member__user").first()
        if gp is None:
            return Response({"allowed": False, "reason": "No existe un pase de invitado con ese código."}, status=404)
        today = timezone.localdate()
        info = {"guest": gp.guest_name, "host": gp.member.user.get_full_name(), "date": gp.date, "code": gp.code}
        if gp.used_at:
            return Response({**info, "allowed": False, "reason": "Este pase ya se usó."}, status=400)
        if gp.date != today:
            return Response({**info, "allowed": False, "reason": f"Este pase es para el {gp.date:%d/%m/%Y}."}, status=400)
        if not _vip_sub(gp.member):
            return Response({**info, "allowed": False, "reason": "El socio que invita ya no tiene un plan VIP vigente."}, status=400)
        gp.used_at, gp.used_branch = timezone.now(), self.branch
        gp.save(update_fields=["used_at", "used_branch", "updated_at"])
        audit(request, "guestpass.redeem", f"Dejó pasar a {gp.guest_name}, invitado de {info['host']}", gp)
        from apps.notifications.services import notify

        notify([gp.member], kind="guest", title=f"{gp.guest_name} ya entró al gimnasio", body="Usó tu pase de invitado de hoy. ¡Que disfruten el entreno!", link="/vip", email=False)
        return Response({**info, "allowed": True})
