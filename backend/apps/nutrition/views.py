from rest_framework import permissions
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.core.access import HasPerm, has_perm
from apps.core.audit import audit
from apps.core.permissions import IsGymMember
from apps.core.viewsets import GymModelViewSet

from .models import NutritionPlan
from .serializers import NutritionPlanSerializer
from .services import ACTIVITY_LABELS, age_on, bmi, bmi_category, suggest


class NutritionPlanViewSet(GymModelViewSet):
    """Planes de nutrición. El equipo con permiso los crea; el socio ve los suyos."""

    model = NutritionPlan
    serializer_class = NutritionPlanSerializer
    filterset_fields = ["member", "is_active", "goal"]

    def get_permissions(self):
        if self.request.method in permissions.SAFE_METHODS or self.action in ("mine", "suggest"):
            return [IsGymMember()]
        return [HasPerm("nutrition.manage")()]

    def get_base_queryset(self):
        qs = NutritionPlan.objects.select_related("member__user", "created_by__user").prefetch_related("meals")
        if not has_perm(self.membership, "nutrition.manage"):
            qs = qs.filter(member=self.membership)
        return qs

    def perform_create(self, serializer):
        plan = serializer.save(gym=self.gym, created_by=self.membership)
        audit(self.request, "nutrition.create", f"Asignó el plan de nutrición {plan.name} a {plan.member.user.get_full_name()}", plan)
        from apps.notifications.services import notify

        notify([plan.member], kind="training", title="Tienes un plan de nutrición nuevo",
               body=f"{plan.name}: {plan.calories} kcal al día, armado por {self.request.user.get_full_name()}.", link="/nutricion")

    def perform_update(self, serializer):
        plan = serializer.save()
        audit(self.request, "nutrition.update", f"Editó el plan de nutrición de {plan.member.user.get_full_name()}", plan)

    @action(detail=False, methods=["get"])
    def mine(self, request):
        plan = NutritionPlan.objects.filter(member=self.membership, is_active=True).prefetch_related("meals").first()
        return Response(NutritionPlanSerializer(plan, context=self.get_serializer_context()).data if plan else None)

    @action(detail=False, methods=["get"])
    def suggest(self, request):
        """Calorías y macros sugeridos para un socio. ``?member=&activity=&goal=``."""
        member = self.membership
        if request.query_params.get("member") and has_perm(self.membership, "nutrition.manage"):
            member = self.gym.members.filter(pk=request.query_params["member"]).first() or member
        last = member.measurements.exclude(weight_kg__isnull=True).order_by("-date", "-id").first()
        weight = float(last.weight_kg) if last else None
        height = float(member.height_cm) if member.height_cm else None
        age = age_on(member.birth_date)
        missing = [label for label, v in (("peso", weight), ("estatura", height), ("fecha de nacimiento", age)) if not v]
        value = bmi(weight, height)
        return Response({
            "weight": weight, "height": height, "age": age, "sex": member.gender or None,
            "bmi": value, "bmi_category": bmi_category(value), "missing": missing,
            "activities": [{"key": k, "label": v} for k, v in ACTIVITY_LABELS.items()],
            "suggestion": suggest(weight, height, age, member.gender, request.query_params.get("activity", "moderate"),
                                  request.query_params.get("goal", "maintain")),
        })
