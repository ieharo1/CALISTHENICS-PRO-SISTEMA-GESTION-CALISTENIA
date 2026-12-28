from datetime import datetime, timedelta

from django.utils import timezone
from rest_framework.exceptions import ValidationError

from .models import TimeEntry

GRACE_MINUTES = 5


def shift_for(employee, when):
    local = timezone.localtime(when)
    shifts = [s for s in employee.shifts.all() if s.weekday == local.weekday()]
    if not shifts:
        return None
    return min(shifts, key=lambda s: abs(datetime.combine(local.date(), s.start_time) - local.replace(tzinfo=None)))


def late_minutes(employee, when):
    shift = shift_for(employee, when)
    if shift is None:
        return 0
    local = timezone.localtime(when).replace(tzinfo=None)
    start = datetime.combine(local.date(), shift.start_time)
    minutes = int((local - start).total_seconds() // 60)
    return minutes if minutes > GRACE_MINUTES else 0


def open_entry(employee):
    return employee.time_entries.filter(clock_out__isnull=True).first()


def clock(employee, *, branch=None, source=TimeEntry.Source.DESK, by=None, when=None):
    """Marca entrada si no tiene una abierta; si la tiene, marca la salida."""
    when = when or timezone.now()
    current = open_entry(employee)
    if current:
        if when - current.clock_in < timedelta(minutes=1):
            raise ValidationError({"detail": f"{employee.first_name} acaba de marcar su entrada."})
        current.clock_out = when
        current.save(update_fields=["clock_out"])
        return current, "out"
    entry = TimeEntry.objects.create(
        gym=employee.gym, employee=employee, branch=branch or employee.branch, clock_in=when, source=source,
        late_minutes=late_minutes(employee, when), recorded_by=by,
    )
    return entry, "in"


def summary(employees, start, end):
    """Horas planeadas y trabajadas, atrasos y faltas por empleado en el rango [start, end]."""
    days = (end - start).days + 1
    rows = []
    entries = TimeEntry.objects.filter(employee__in=employees, clock_in__date__range=(start, end))
    by_emp = {}
    for e in entries:
        by_emp.setdefault(e.employee_id, []).append(e)
    today = timezone.localdate()
    for emp in employees:
        shifts = list(emp.shifts.all())
        planned = 0.0
        absences = 0
        mine = by_emp.get(emp.id, [])
        worked_days = {timezone.localtime(e.clock_in).date() for e in mine}
        for i in range(days):
            d = start + timedelta(days=i)
            day_shifts = [s for s in shifts if s.weekday == d.weekday()]
            planned += sum(s.hours for s in day_shifts)
            if day_shifts and d < today and d not in worked_days and (emp.hire_date is None or d >= emp.hire_date):
                absences += 1
        worked = round(sum(e.hours for e in mine), 2)
        rows.append({
            "employee": emp.id, "name": emp.full_name, "position": emp.get_position_display(), "color": emp.color,
            "planned_hours": round(planned, 2), "worked_hours": worked, "late_count": sum(1 for e in mine if e.late_minutes),
            "late_minutes": sum(e.late_minutes for e in mine), "absences": absences, "entries": len(mine),
            "on_shift": any(e.clock_out is None for e in mine),
            "estimated_pay": round(worked * float(emp.hourly_rate), 2) if emp.hourly_rate else (float(emp.salary) if emp.salary else None),
        })
    return rows
