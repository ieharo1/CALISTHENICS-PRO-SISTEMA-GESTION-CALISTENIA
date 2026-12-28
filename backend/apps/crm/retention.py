"""Retención: quién está por irse, quién debe renovar, a quién recuperar y los números del mes."""

from datetime import timedelta
from decimal import Decimal

from django.db.models import Max, Q
from django.utils import timezone
from rest_framework import serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.access import HasPerm, has_perm
from apps.core.audit import audit
from apps.core.tenancy import GymScopedMixin
from apps.gyms.models import GymMember
from apps.memberships.models import Subscription

from .models import MemberNudge

RISK_DAYS = 14

TEMPLATES = {
    "miss_you": ("Te extrañamos en {gym}", "Hola {name}, hace {days} días que no te vemos. Tu plan sigue activo: ven esta semana y retomamos juntos."),
    "renew": ("Tu plan vence el {end}", "Hola {name}, tu plan {plan} vence el {end}. Renueva en recepción o desde la app y sigue sin pausas."),
    "win_back": ("Vuelve a {gym}", "Hola {name}, te extrañamos. Pasa por recepción y retomamos tu entrenamiento cuando quieras."),
}


def _monthly(sub):
    days = max((sub.end_date - sub.start_date).days + 1, 1)
    return (sub.price - sub.discount) * Decimal(30) / Decimal(days)


def _month_end(d):
    nxt = (d.replace(day=28) + timedelta(days=4)).replace(day=1)
    return nxt - timedelta(days=1)


def _active_on(subs, day):
    return {s.member_id for s in subs if s.start_date <= day <= s.end_date and s.status not in ("cancelled", "frozen")}


class RetentionView(GymScopedMixin, APIView):
    permission_classes = [HasPerm("leads.manage")]

    def get(self, request):
        gym, today = self.gym, timezone.localdate()
        members = GymMember.objects.filter(gym=gym, role=GymMember.Role.MEMBER, is_active=True).select_related("user")
        if self.branch is not None:
            members = members.filter(Q(home_branch=self.branch) | Q(home_branch__isnull=True))
        members = members.annotate(last_visit=Max("checkins__checked_in_at"))
        by_id = {m.id: m for m in members}
        subs = list(Subscription.objects.filter(gym=gym, member_id__in=by_id).exclude(status="cancelled").select_related("plan"))
        latest = {}
        for s in sorted(subs, key=lambda s: (s.end_date, s.id)):
            latest[s.member_id] = s
        current = {mid: s for mid, s in latest.items() if s.end_date >= today and s.start_date <= today and s.status != "frozen"}
        nudges = {}
        for n in MemberNudge.objects.filter(gym=gym, member_id__in=by_id, created_at__gte=timezone.now() - timedelta(days=30)):
            nudges.setdefault(n.member_id, n)

        def row(m, sub, **extra):
            lv = m.last_visit and timezone.localtime(m.last_visit).date()
            n = nudges.get(m.id)
            return {"id": m.id, "name": m.user.get_full_name(), "phone": m.user.phone, "code": m.code,
                    "plan": sub.plan.name if sub else None, "end_date": sub.end_date if sub else None,
                    "last_visit": lv, "days_away": (today - lv).days if lv else None,
                    "last_nudge": {"kind": n.get_kind_display(), "at": n.created_at} if n else None, **extra}

        at_risk, expiring, lost = [], [], []
        for mid, sub in current.items():
            m = by_id[mid]
            lv = m.last_visit and timezone.localtime(m.last_visit).date()
            if (lv and (today - lv).days >= RISK_DAYS) or (not lv and (today - sub.start_date).days >= RISK_DAYS):
                at_risk.append(row(m, sub))
            if sub.end_date <= today + timedelta(days=14):
                renewed = any(s.member_id == mid and s.start_date > sub.end_date for s in subs)
                if not renewed:
                    expiring.append(row(m, sub, days_left=(sub.end_date - today).days))
        for mid, sub in latest.items():
            if mid in current or sub.status == "frozen":
                continue
            if today - timedelta(days=60) <= sub.end_date < today:
                lost.append(row(by_id[mid], sub, days_since=(today - sub.end_date).days))
        at_risk.sort(key=lambda r: -(r["days_away"] or 999))
        expiring.sort(key=lambda r: r["days_left"])
        lost.sort(key=lambda r: r["days_since"])

        # Números del mes
        start30 = today - timedelta(days=30)
        ended = [s for s in latest.values() if start30 <= s.end_date < today and s.member_id not in current and s.status != "frozen"]
        base = len(current) + len(ended)
        expired_30 = [s for s in subs if start30 <= s.end_date < today]
        renewed_30 = [s for s in expired_30 if any(o.member_id == s.member_id and o.start_date > s.end_date for o in subs)]
        visits = sum(1 for m in by_id.values() if m.id in current and m.last_visit and timezone.localtime(m.last_visit).date() >= start30)
        metrics = {
            "active": len(current),
            "new_30d": sum(1 for m in by_id.values() if m.joined_on >= start30),
            "churn_30d": len(ended),
            "churn_rate": round(100 * len(ended) / base, 1) if base else 0,
            "renewal_rate": round(100 * len(renewed_30) / len(expired_30)) if expired_30 else None,
            "engaged": round(100 * visits / len(current)) if current else 0,
            "at_risk": len(at_risk),
        }
        if has_perm(self.membership, "revenue.view"):
            mrr = sum((_monthly(s) for s in current.values()), Decimal(0))
            metrics["mrr"] = str(mrr.quantize(Decimal("0.01")))
            metrics["arpu"] = str((mrr / len(current)).quantize(Decimal("0.01"))) if current else "0.00"
        trend = []
        month = today.replace(day=1)
        months = []
        for _ in range(6):
            months.append(month)
            month = (month - timedelta(days=1)).replace(day=1)
        for first in reversed(months):
            last = min(_month_end(first), today)
            active = _active_on(subs, last)
            before = _active_on(subs, first - timedelta(days=1))
            trend.append({"month": first.isoformat(), "active": len(active), "gained": len(active - before), "lost": len(before - active)})
        return Response({"metrics": metrics, "trend": trend, "at_risk": at_risk, "expiring": expiring, "lost": lost,
                         "risk_days": RISK_DAYS})


class NudgeSerializer(serializers.Serializer):
    member_ids = serializers.ListField(child=serializers.IntegerField(), min_length=1, max_length=200)
    kind = serializers.ChoiceField(choices=MemberNudge.Kind.choices)
    message = serializers.CharField(required=False, allow_blank=True, max_length=600)


class NudgeView(GymScopedMixin, APIView):
    """Manda un aviso en la app (y correo de prueba) a los socios elegidos."""

    permission_classes = [HasPerm("leads.manage")]

    def get(self, request):
        return Response({k: {"title": t, "body": b} for k, (t, b) in TEMPLATES.items()})

    def post(self, request):
        from apps.memberships.selectors import latest_subscription
        from apps.notifications.services import notify

        s = NudgeSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        members = list(GymMember.objects.filter(gym=self.gym, id__in=d["member_ids"], role="member").select_related("user", "gym"))
        if not members:
            return Response({"error": True, "message": "Elige al menos un socio."}, status=400)
        title_t, body_t = TEMPLATES[d["kind"]]
        custom = (d.get("message") or "").strip()
        today = timezone.localdate()
        for m in members:
            sub = latest_subscription(m)
            last = m.checkins.order_by("-checked_in_at").first()
            days = (today - timezone.localtime(last.checked_in_at).date()).days if last else RISK_DAYS
            ctx = {"gym": self.gym.name, "name": m.user.first_name, "days": days,
                   "plan": sub.plan.name if sub else "", "end": f"{sub.end_date:%d/%m}" if sub else ""}
            body = custom.replace("{nombre}", m.user.first_name) if custom else body_t.format(**ctx)
            notify([m], kind="membership", title=title_t.format(**ctx), body=body, link="/mi-membresia")
            MemberNudge.objects.create(gym=self.gym, member=m, kind=d["kind"], message=body, created_by=request.user)
        audit(request, "retention.nudge", f"Mandó «{MemberNudge.Kind(d['kind']).label}» a {len(members)} socio(s)", None)
        return Response({"sent": len(members)})


