from django.db import transaction
from rest_framework import serializers

from apps.core.serializers import GymScopedPrimaryKeyField
from apps.gyms.models import GymMember

from .models import Meal, NutritionPlan


class MealSerializer(serializers.ModelSerializer):
    foods_list = serializers.SerializerMethodField()

    class Meta:
        model = Meal
        fields = ["id", "order", "name", "time", "foods", "foods_list", "calories", "protein_g", "carbs_g", "fat_g"]
        read_only_fields = ["id"]

    def get_foods_list(self, obj):
        return [line.strip() for line in obj.foods.splitlines() if line.strip()]


class NutritionPlanSerializer(serializers.ModelSerializer):
    meals = MealSerializer(many=True, required=False)
    member_id = GymScopedPrimaryKeyField(source="member", queryset=GymMember.objects.all(), write_only=True)
    member = serializers.SerializerMethodField()
    created_by_name = serializers.CharField(source="created_by.user.get_full_name", read_only=True, default=None)
    goal_display = serializers.CharField(source="get_goal_display", read_only=True)
    meals_total = serializers.SerializerMethodField()

    class Meta:
        model = NutritionPlan
        fields = [
            "id", "member", "member_id", "name", "goal", "goal_display", "calories", "protein_g", "carbs_g", "fat_g",
            "water_l", "notes", "start_date", "is_active", "meals", "meals_total", "created_by_name", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def get_member(self, obj):
        return {"id": obj.member_id, "name": obj.member.user.get_full_name(), "code": obj.member.code}

    def get_meals_total(self, obj):
        meals = obj.meals.all()
        return {k: sum(getattr(m, k) for m in meals) for k in ("calories", "protein_g", "carbs_g", "fat_g")}

    def validate(self, attrs):
        p, c, f = attrs.get("protein_g"), attrs.get("carbs_g"), attrs.get("fat_g")
        kcal = attrs.get("calories")
        if None not in (p, c, f, kcal) and kcal:
            from_macros = p * 4 + c * 4 + f * 9
            if abs(from_macros - kcal) > kcal * 0.15:
                raise serializers.ValidationError(
                    {"calories": f"Los macros suman {from_macros} kcal y el plan dice {kcal}. Ajusta uno de los dos."}
                )
        return attrs

    def _save_meals(self, plan, meals):
        plan.meals.all().delete()
        for i, meal in enumerate(meals):
            meal.pop("id", None)
            meal["order"] = i
            Meal.objects.create(plan=plan, **meal)

    @transaction.atomic
    def create(self, data):
        meals = data.pop("meals", [])
        plan = NutritionPlan.objects.create(**data)
        self._save_meals(plan, meals)
        if plan.is_active:
            NutritionPlan.objects.filter(member=plan.member, is_active=True).exclude(pk=plan.pk).update(is_active=False)
        return plan

    @transaction.atomic
    def update(self, plan, data):
        meals = data.pop("meals", None)
        plan = super().update(plan, data)
        if meals is not None:
            self._save_meals(plan, meals)
        if plan.is_active:
            NutritionPlan.objects.filter(member=plan.member, is_active=True).exclude(pk=plan.pk).update(is_active=False)
        return plan
