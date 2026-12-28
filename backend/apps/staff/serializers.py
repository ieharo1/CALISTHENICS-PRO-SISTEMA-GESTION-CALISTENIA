from rest_framework import serializers

from apps.core.serializers import GymScopedPrimaryKeyField
from apps.gyms.models import Branch, GymMember

from .models import Employee, Shift, TimeEntry


class ShiftSerializer(serializers.ModelSerializer):
    employee_id = GymScopedPrimaryKeyField(source="employee", queryset=Employee.objects.all())
    branch_id = GymScopedPrimaryKeyField(source="branch", queryset=Branch.objects.all(), required=False, allow_null=True)
    branch_name = serializers.CharField(source="branch.name", read_only=True, default=None)
    employee_name = serializers.CharField(source="employee.full_name", read_only=True)
    color = serializers.CharField(source="employee.color", read_only=True)
    hours = serializers.FloatField(read_only=True)

    class Meta:
        model = Shift
        fields = ["id", "employee_id", "employee_name", "color", "branch_id", "branch_name", "weekday", "start_time", "end_time", "hours"]

    def validate_weekday(self, value):
        if value > 6:
            raise serializers.ValidationError("El día va de lunes (0) a domingo (6).")
        return value

    def validate(self, attrs):
        start = attrs.get("start_time", getattr(self.instance, "start_time", None))
        end = attrs.get("end_time", getattr(self.instance, "end_time", None))
        if start and end and start == end:
            raise serializers.ValidationError({"end_time": "La salida debe ser distinta de la entrada."})
        emp = attrs.get("employee", getattr(self.instance, "employee", None))
        day = attrs.get("weekday", getattr(self.instance, "weekday", None))
        if emp and day is not None and start and end and end > start:
            clash = Shift.objects.filter(employee=emp, weekday=day, start_time__lt=end, end_time__gt=start)
            if self.instance:
                clash = clash.exclude(pk=self.instance.pk)
            if clash.exists():
                raise serializers.ValidationError({"start_time": "Se cruza con otro turno de la misma persona ese día."})
        return attrs


class EmployeeSerializer(serializers.ModelSerializer):
    branch_id = GymScopedPrimaryKeyField(source="branch", queryset=Branch.objects.all(), required=False, allow_null=True)
    member_id = GymScopedPrimaryKeyField(source="member", queryset=GymMember.objects.all(), required=False, allow_null=True)
    branch_name = serializers.CharField(source="branch.name", read_only=True, default=None)
    position_display = serializers.CharField(source="get_position_display", read_only=True)
    contract_display = serializers.CharField(source="get_contract_display", read_only=True)
    full_name = serializers.CharField(read_only=True)
    shifts = ShiftSerializer(many=True, read_only=True)
    weekly_hours = serializers.SerializerMethodField()
    on_shift = serializers.SerializerMethodField()
    account = serializers.SerializerMethodField()

    class Meta:
        model = Employee
        fields = ["id", "first_name", "last_name", "full_name", "id_number", "position", "position_display", "contract",
                  "contract_display", "phone", "email", "hire_date", "salary", "hourly_rate", "color", "notes", "is_active",
                  "branch_id", "branch_name", "member_id", "account", "shifts", "weekly_hours", "on_shift", "created_at"]
        read_only_fields = ["id", "created_at"]

    def get_weekly_hours(self, obj):
        return round(sum(s.hours for s in obj.shifts.all()), 2)

    def get_on_shift(self, obj):
        e = next((t for t in getattr(obj, "open_entries", []) or []), None)
        return {"id": e.id, "since": e.clock_in} if e else None

    def get_account(self, obj):
        if not obj.member_id:
            return None
        return {"id": obj.member_id, "email": obj.member.user.email, "role": obj.member.get_role_display()}

    def validate_member_id(self, value):
        if value is not None and not value.is_staff:
            raise serializers.ValidationError("Solo se vincula una cuenta del equipo.")
        if value is not None:
            qs = Employee.objects.filter(member=value)
            if self.instance:
                qs = qs.exclude(pk=self.instance.pk)
            if qs.exists():
                raise serializers.ValidationError("Esa cuenta ya está vinculada a otra ficha.")
        return value

    def validate_id_number(self, value):
        from apps.invoicing.sri import valid_cedula

        value = value.strip()
        if value and value.isdigit() and len(value) == 10 and not valid_cedula(value):
            raise serializers.ValidationError("La cédula no es válida.")
        return value

    def to_representation(self, obj):
        data = super().to_representation(obj)
        if not self.context.get("can_pay"):
            data.pop("salary", None)
            data.pop("hourly_rate", None)
        return data


class TimeEntrySerializer(serializers.ModelSerializer):
    employee_id = GymScopedPrimaryKeyField(source="employee", queryset=Employee.objects.all())
    employee_name = serializers.CharField(source="employee.full_name", read_only=True)
    color = serializers.CharField(source="employee.color", read_only=True)
    branch_id = GymScopedPrimaryKeyField(source="branch", queryset=Branch.objects.all(), required=False, allow_null=True)
    branch_name = serializers.CharField(source="branch.name", read_only=True, default=None)
    source_display = serializers.CharField(source="get_source_display", read_only=True)
    hours = serializers.FloatField(read_only=True)

    class Meta:
        model = TimeEntry
        fields = ["id", "employee_id", "employee_name", "color", "branch_id", "branch_name", "clock_in", "clock_out",
                  "source", "source_display", "late_minutes", "hours", "notes"]
        read_only_fields = ["id", "source", "late_minutes"]

    def validate(self, attrs):
        cin = attrs.get("clock_in", getattr(self.instance, "clock_in", None))
        cout = attrs.get("clock_out", getattr(self.instance, "clock_out", None))
        if cin and cout and cout <= cin:
            raise serializers.ValidationError({"clock_out": "La salida debe ser después de la entrada."})
        return attrs
