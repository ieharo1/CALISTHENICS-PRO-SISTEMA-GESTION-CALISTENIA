from datetime import timedelta

from django.db.models import Count
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.access import has_perm
from apps.core.permissions import IsGymMember
from apps.core.tenancy import GymScopedMixin
from apps.gyms.models import GymMember

from .catalog import POINTS, progress
from .models import MemberAchievement

METRICS = {"points": "Puntos", "visits": "Entradas", "workouts": "Entrenos", "classes": "Clases"}
PERIODS = {"month": "Este mes", "year": "Este año", "all": "Siempre"}


def _since(period):
    today = timezone.localdate()
    if period == "month":
        return today.replace(day=1)
    if period == "year":
        return today.replace(month=1, day=1)
    return None


def scores(gym, period="month", branch=None):
    """{member_id: {visits, workouts, classes, achievements, points}} para los socios que aparecen en el ranking."""
    from apps.attendance.models import CheckIn
    from apps.classes.models import ClassBooking
    from apps.workouts.models import WorkoutSession

    since = _since(period)
    members = GymMember.objects.filter(gym=gym, role="member", is_active=True, show_in_ranking=True)
    if branch is not None:
        members = members.filter(home_branch=branch)
    ids = set(members.values_list("id", flat=True))

    def count(qs, field):
        if since:
            qs = qs.filter(**{f"{field}__gte": since})
        return {r["member"]: r["n"] for r in qs.filter(member_id__in=ids).values("member").annotate(n=Count("id"))}

    visits = count(CheckIn.objects.filter(gym=gym), "checked_in_at__date")
    workouts = count(WorkoutSession.objects.filter(gym=gym, finished_at__isnull=False), "date")
    classes = count(ClassBooking.objects.filter(gym=gym, status="attended"), "date")
    achievements = count(MemberAchievement.objects.filter(gym=gym), "unlocked_at__date")
    out = {}
    for mid in ids:
        row = {"visits": visits.get(mid, 0), "workouts": workouts.get(mid, 0), "classes": classes.get(mid, 0),
               "achievements": achievements.get(mid, 0)}
        row["points"] = (row["visits"] * POINTS["visit"] + row["workouts"] * POINTS["workout"] + row["classes"] * POINTS["class"]
                         + row["achievements"] * POINTS["achievement"])
        out[mid] = row
    return out


class RankingView(GymScopedMixin, APIView):
    permission_classes = [IsGymMember]

    def get(self, request):
        metric = request.query_params.get("metric", "points")
        metric = metric if metric in METRICS else "points"
        period = request.query_params.get("period", "month")
        period = period if period in PERIODS else "month"
        branch = self.branch
        me = self.membership
        if request.query_params.get("scope") == "branch" and me.role == "member" and me.home_branch_id:
            branch = me.home_branch
        table = scores(self.gym, period, branch)
        staff = me.role != "member" and has_perm(me, "members.view")
        people = {m.id: m for m in GymMember.objects.filter(id__in=table).select_related("user", "home_branch")}
        ordered = sorted(table.items(), key=lambda kv: (-kv[1][metric], -kv[1]["points"], people[kv[0]].user.first_name))
        ordered = [kv for kv in ordered if kv[1][metric] > 0]
        rows, pos, last = [], 0, None
        for i, (mid, sc) in enumerate(ordered, start=1):
            if sc[metric] != last:
                pos, last = i, sc[metric]
            m = people[mid]
            name = m.user.get_full_name() if staff or mid == me.id else f"{m.user.first_name} {m.user.last_name[:1]}.".strip()
            rows.append({"position": pos, "member_id": mid if staff or mid == me.id else None, "name": name,
                         "initials": m.user.initials, "branch": m.home_branch.name if m.home_branch else None,
                         "is_me": mid == me.id, "value": sc[metric], **sc})
        mine = next((r for r in rows if r["is_me"]), None)
        return Response({
            "metric": metric, "metric_label": METRICS[metric], "period": period, "period_label": PERIODS[period],
            "metrics": METRICS, "periods": PERIODS, "points": POINTS, "total": len(rows), "results": rows[:50], "me": mine,
            "hidden": me.role == "member" and not me.show_in_ranking,
        })


class AchievementsView(GymScopedMixin, APIView):
    """Logros del socio (``?member=`` para que el equipo vea los de alguien)."""

    permission_classes = [IsGymMember]

    def get(self, request):
        member = self.membership
        if request.query_params.get("member") and has_perm(self.membership, "members.view"):
            member = get_object_or_404(GymMember, gym=self.gym, pk=request.query_params["member"])
        items, m = progress(member)
        done = [i for i in items if i["unlocked"]]
        nxt = sorted((i for i in items if not i["unlocked"]), key=lambda i: -(i["value"] / i["goal"]))[:3]
        month = scores(self.gym, "month").get(member.id) if member.role == "member" else None
        recent = timezone.now() - timedelta(days=7)
        return Response({"items": items, "unlocked": len(done), "total": len(items), "next": nxt, "metrics": m, "month": month,
                         "new": [i["code"] for i in done if i["unlocked_at"] and i["unlocked_at"] >= recent],
                         "show_in_ranking": member.show_in_ranking})

    def put(self, request):
        member = self.membership
        if "show_in_ranking" in request.data:
            member.show_in_ranking = bool(request.data["show_in_ranking"])
            member.save(update_fields=["show_in_ranking"])
        return Response({"show_in_ranking": member.show_in_ranking})
