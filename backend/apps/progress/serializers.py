from rest_framework import serializers

from .models import BodyMeasurement


class BodyMeasurementSerializer(serializers.ModelSerializer):
    member_id = serializers.IntegerField(read_only=True)
    date = serializers.DateField(required=False)
    bmi = serializers.SerializerMethodField()

    def get_bmi(self, obj):
        from apps.nutrition.services import bmi

        return bmi(obj.weight_kg, obj.member.height_cm)

    class Meta:
        model = BodyMeasurement
        fields = [
            "id", "member_id", "date", "weight_kg", "body_fat_pct", "muscle_mass_kg", "chest_cm", "waist_cm", "hips_cm",
            "arm_cm", "thigh_cm", "notes", "created_at", "bmi",
        ]
        read_only_fields = ["created_at"]

    def validate(self, attrs):
        fields = [f for f in self.Meta.fields if f.endswith(("_kg", "_pct", "_cm"))]
        if self.instance is None and not any(attrs.get(f) is not None for f in fields):
            raise serializers.ValidationError("Registra al menos una medida.")
        return attrs
