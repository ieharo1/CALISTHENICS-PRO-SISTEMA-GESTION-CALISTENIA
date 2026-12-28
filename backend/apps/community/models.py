"""Muro de novedades, promociones y eventos; auspiciantes; calificaciones con estrellas."""

from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

from apps.core.models import TimeStampedModel


class Post(TimeStampedModel):
    class Kind(models.TextChoices):
        NEWS = "news", "Novedad"
        PROMO = "promo", "Promoción"
        EVENT = "event", "Evento"

    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="posts")
    branch = models.ForeignKey("gyms.Branch", on_delete=models.SET_NULL, null=True, blank=True, related_name="posts",
                               help_text="Vacío = todas las sedes")
    kind = models.CharField(max_length=10, choices=Kind.choices, default=Kind.NEWS)
    title = models.CharField("título", max_length=140)
    body = models.TextField("texto")
    color = models.CharField(max_length=7, default="#F97316")
    pinned = models.BooleanField("fijada arriba", default=False)
    vip_only = models.BooleanField("solo socios VIP", default=False)
    is_published = models.BooleanField("publicada", default=True)
    # promociones
    promo_code = models.CharField("código", max_length=30, blank=True)
    valid_until = models.DateField("válida hasta", null=True, blank=True)
    # eventos
    starts_at = models.DateTimeField("inicio", null=True, blank=True)
    ends_at = models.DateTimeField("fin", null=True, blank=True)
    location = models.CharField("lugar", max_length=150, blank=True)
    capacity = models.PositiveIntegerField("cupos", null=True, blank=True)
    sponsor = models.ForeignKey("community.Sponsor", on_delete=models.SET_NULL, null=True, blank=True, related_name="posts")
    notified = models.BooleanField(default=False)
    created_by = models.ForeignKey("gyms.GymMember", on_delete=models.SET_NULL, null=True, blank=True, related_name="+")

    class Meta:
        ordering = ["-pinned", "-created_at", "-id"]


class PostLike(models.Model):
    post = models.ForeignKey(Post, on_delete=models.CASCADE, related_name="likes")
    member = models.ForeignKey("gyms.GymMember", on_delete=models.CASCADE, related_name="post_likes")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["post", "member"], name="unique_like")]


class EventRsvp(models.Model):
    post = models.ForeignKey(Post, on_delete=models.CASCADE, related_name="rsvps")
    member = models.ForeignKey("gyms.GymMember", on_delete=models.CASCADE, related_name="rsvps")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]
        constraints = [models.UniqueConstraint(fields=["post", "member"], name="unique_rsvp")]


class Sponsor(TimeStampedModel):
    class Tier(models.TextChoices):
        GOLD = "gold", "Oro"
        SILVER = "silver", "Plata"
        BRONZE = "bronze", "Bronce"

    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="sponsors")
    name = models.CharField("nombre", max_length=100)
    category = models.CharField("rubro", max_length=60, blank=True)
    description = models.TextField("descripción", blank=True)
    benefit = models.CharField("beneficio para socios", max_length=200, blank=True)
    promo_code = models.CharField("código de descuento", max_length=30, blank=True)
    website = models.URLField("sitio web", blank=True)
    phone = models.CharField("teléfono", max_length=30, blank=True)
    address = models.CharField("dirección", max_length=200, blank=True)
    tier = models.CharField("nivel", max_length=10, choices=Tier.choices, default=Tier.SILVER)
    color = models.CharField(max_length=7, default="#3B82F6")
    starts_on = models.DateField("desde", null=True, blank=True)
    ends_on = models.DateField("hasta", null=True, blank=True)
    is_active = models.BooleanField("activo", default=True)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["order", "name"]
        constraints = [models.UniqueConstraint(fields=["gym", "name"], name="unique_sponsor_name_per_gym")]


class Rating(TimeStampedModel):
    class Target(models.TextChoices):
        CLASS = "class", "Clase"
        TRAINER = "trainer", "Entrenador"
        PRODUCT = "product", "Producto"

    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="ratings")
    member = models.ForeignKey("gyms.GymMember", on_delete=models.CASCADE, related_name="ratings_given")
    target = models.CharField(max_length=10, choices=Target.choices)
    gym_class = models.ForeignKey("classes.GymClass", on_delete=models.CASCADE, null=True, blank=True, related_name="ratings")
    trainer = models.ForeignKey("gyms.GymMember", on_delete=models.CASCADE, null=True, blank=True, related_name="ratings")
    product = models.ForeignKey("store.Product", on_delete=models.CASCADE, null=True, blank=True, related_name="ratings")
    stars = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])
    comment = models.CharField("comentario", max_length=500, blank=True)
    is_hidden = models.BooleanField("oculto", default=False)

    class Meta:
        ordering = ["-updated_at", "-id"]
        constraints = [
            models.UniqueConstraint(fields=["member", "gym_class"], name="unique_class_rating"),
            models.UniqueConstraint(fields=["member", "trainer"], name="unique_trainer_rating"),
            models.UniqueConstraint(fields=["member", "product"], name="unique_product_rating"),
        ]
