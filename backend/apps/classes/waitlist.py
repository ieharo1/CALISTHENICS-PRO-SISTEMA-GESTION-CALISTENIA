"""Lista de espera: entrar, salir y subir solo al primero cuando se libera un cupo."""

from django.db import transaction
from django.utils import timezone

from .models import ClassBooking, WaitlistEntry


def taken(klass, day):
    return ClassBooking.objects.filter(gym_class=klass, date=day).exclude(status="cancelled").count()


def position(entry):
    from django.db.models import Q

    ahead = Q(created_at__lt=entry.created_at) | Q(created_at=entry.created_at, id__lt=entry.id)
    return WaitlistEntry.objects.filter(ahead, gym_class=entry.gym_class, date=entry.date, status="waiting").count() + 1


@transaction.atomic
def promote(klass, day):
    """Llena los cupos libres con la gente en espera, en orden de llegada. Devuelve las reservas creadas."""
    from apps.notifications.services import notify

    if day < timezone.localdate():
        return []
    created = []
    while taken(klass, day) < klass.capacity:
        entry = (WaitlistEntry.objects.select_for_update().select_related("member__user", "member__gym")
                 .filter(gym_class=klass, date=day, status="waiting").order_by("created_at", "id").first())
        if entry is None:
            break
        booking, _ = ClassBooking.objects.update_or_create(
            gym_class=klass, member=entry.member, date=day, defaults={"gym": klass.gym, "status": ClassBooking.Status.BOOKED})
        entry.status, entry.promoted_at = WaitlistEntry.Status.PROMOTED, timezone.now()
        entry.save(update_fields=["status", "promoted_at"])
        created.append(booking)
        notify([entry.member], kind="class", title=f"¡Entraste a {klass.name}!",
               body=f"Se liberó un cupo y ya tienes tu reserva para el {day:%d/%m} a las {klass.start_time:%H:%M}. "
                    "Si no puedes ir, cancélala para que entre otra persona.",
               link="/mis-clases")
    return created
