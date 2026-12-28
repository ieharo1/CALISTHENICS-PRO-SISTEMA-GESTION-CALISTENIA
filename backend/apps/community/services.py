from django.db.models import Q
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError

from apps.classes.models import ClassBooking, GymClass
from apps.gyms.models import GymMember
from apps.notifications.services import notify
from apps.store.models import OrderItem, Product

from .models import Post, Rating


def audience(post):
    """Socios que deben enterarse de una publicación (sede y VIP)."""
    from apps.store.services import is_vip

    qs = GymMember.objects.filter(gym=post.gym, role="member", is_active=True).select_related("user", "gym")
    if post.branch_id:
        qs = qs.filter(Q(home_branch=post.branch) | Q(home_branch__isnull=True))
    members = list(qs)
    if post.vip_only:
        members = [m for m in members if is_vip(m)]
    return members


def announce(post):
    if post.notified or not post.is_published:
        return 0
    link = "/novedades"
    body = post.body if len(post.body) < 280 else post.body[:277] + "…"
    extra = ""
    if post.kind == Post.Kind.PROMO and post.promo_code:
        extra = f"\n\nCódigo: {post.promo_code}"
    if post.kind == Post.Kind.EVENT and post.starts_at:
        when = timezone.localtime(post.starts_at)
        extra = f"\n\nCuándo: {when:%d/%m/%Y a las %H:%M}" + (f"\nDónde: {post.location}" if post.location else "")
    prefix = {"news": "Novedad", "promo": "Promoción", "event": "Evento"}[post.kind]
    sent = notify(audience(post), kind=post.kind, title=f"{prefix}: {post.title}", body=body + extra, link=link,
                  email_body=post.body + extra)
    post.notified = True
    post.save(update_fields=["notified", "updated_at"])
    return len(sent)


def rating_target(gym, member, target, target_id):
    """Devuelve el objeto calificado si el socio puede calificarlo."""
    today = timezone.localdate()
    if target == Rating.Target.CLASS:
        obj = GymClass.objects.filter(gym=gym, pk=target_id).first()
        if obj is None:
            raise ValidationError({"target_id": "No encontramos esa clase."})
        if not ClassBooking.objects.filter(gym_class=obj, member=member, date__lte=today).exclude(status="cancelled").exists():
            raise PermissionDenied("Califica una clase después de asistir a ella.")
        return {"gym_class": obj}
    if target == Rating.Target.TRAINER:
        obj = GymMember.objects.filter(gym=gym, pk=target_id, role__in=["trainer", "owner", "admin"]).first()
        if obj is None:
            raise ValidationError({"target_id": "No encontramos a ese entrenador."})
        took_class = ClassBooking.objects.filter(member=member, gym_class__trainer=obj, date__lte=today).exclude(status="cancelled").exists()
        if member.trainer_id != obj.id and not took_class:
            raise PermissionDenied("Califica a un entrenador con el que hayas entrenado.")
        return {"trainer": obj}
    obj = Product.objects.filter(gym=gym, pk=target_id).first()
    if obj is None:
        raise ValidationError({"target_id": "No encontramos ese producto."})
    if not OrderItem.objects.filter(product=obj, order__member=member, order__status="paid").exists():
        raise PermissionDenied("Califica un producto después de comprarlo.")
    return {"product": obj}
