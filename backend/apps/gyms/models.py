"""Gimnasios (inquilinos), su gente y las invitaciones."""

import secrets
import uuid
from datetime import timedelta

from django.conf import settings
from django.core.validators import RegexValidator
from django.db import models
from django.utils import timezone
from django.utils.text import slugify

from apps.core.models import TimeStampedModel

hex_color = RegexValidator(r"^#[0-9A-Fa-f]{6}$", "Usa un color hexadecimal como #F97316.")

JOIN_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def new_join_code():
    return "".join(secrets.choice(JOIN_CODE_ALPHABET) for _ in range(6))


class Gym(TimeStampedModel):
    name = models.CharField("nombre", max_length=120)
    slug = models.SlugField("identificador", max_length=140, unique=True)
    legal_name = models.CharField("razón social", max_length=160, blank=True)
    tax_id = models.CharField("RUC / identificación fiscal", max_length=30, blank=True)
    email = models.EmailField("correo de contacto", blank=True)
    phone = models.CharField("teléfono", max_length=30, blank=True)
    whatsapp = models.CharField("WhatsApp", max_length=30, blank=True)
    address = models.CharField("dirección", max_length=200, blank=True)
    city = models.CharField("ciudad", max_length=80, blank=True)
    country = models.CharField("país", max_length=60, default="Ecuador")
    timezone = models.CharField("zona horaria", max_length=60, default="America/Guayaquil")
    currency = models.CharField("moneda", max_length=3, default="USD")
    opening_hours = models.CharField("horario de atención", max_length=200, blank=True)
    logo = models.ImageField("logo", upload_to="gyms/logos/", null=True, blank=True)
    brand_color = models.CharField("color de marca", max_length=7, default="#F97316", validators=[hex_color])
    join_code = models.CharField("código para socios", max_length=12, unique=True, default=new_join_code)
    allow_self_signup = models.BooleanField("socios pueden registrarse con código", default=True)
    checkin_requires_membership = models.BooleanField(
        "pedir membresía vigente para registrar asistencia", default=True
    )
    expiring_notice_days = models.PositiveSmallIntegerField("días de aviso antes de vencer", default=7)
    store_enabled = models.BooleanField("tienda en la app de socios", default=True)
    vip_store_discount = models.DecimalField("descuento VIP en la tienda %", max_digits=5, decimal_places=2, default=10)
    vip_guest_passes = models.PositiveSmallIntegerField("pases de invitado VIP por mes", default=2)
    role_permissions = models.JSONField(
        "permisos por rol", default=dict, blank=True, help_text="Rol -> lista de permisos. Vacío: los de fábrica."
    )
    setup_dismissed_at = models.DateTimeField("primeros pasos cerrados", null=True, blank=True)
    is_active = models.BooleanField("activo", default=True)

    class Meta:
        verbose_name = "gimnasio"
        verbose_name_plural = "gimnasios"
        ordering = ["name"]

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        if not self.slug:
            base = slugify(self.name)[:120] or "gimnasio"
            slug, n = base, 2
            while Gym.objects.filter(slug=slug).exclude(pk=self.pk).exists():
                slug = f"{base}-{n}"
                n += 1
            self.slug = slug
        super().save(*args, **kwargs)

    def regenerate_join_code(self):
        code = new_join_code()
        while Gym.objects.filter(join_code=code).exists():
            code = new_join_code()
        self.join_code = code
        self.save(update_fields=["join_code", "updated_at"])
        return code


class Branch(TimeStampedModel):
    """Sede del gimnasio. Socios, clases, entradas y ventas pueden ser de una sede."""

    gym = models.ForeignKey(Gym, on_delete=models.CASCADE, related_name="branches", verbose_name="gimnasio")
    name = models.CharField("nombre", max_length=80)
    address = models.CharField("dirección", max_length=200, blank=True)
    city = models.CharField("ciudad", max_length=80, blank=True)
    phone = models.CharField("teléfono", max_length=30, blank=True)
    opening_hours = models.CharField("horario", max_length=200, blank=True)
    capacity = models.PositiveSmallIntegerField("aforo", null=True, blank=True)
    color = models.CharField("color", max_length=7, default="#F97316", validators=[hex_color])
    is_main = models.BooleanField("sede principal", default=False)
    is_active = models.BooleanField("activa", default=True)

    class Meta:
        verbose_name = "sede"
        verbose_name_plural = "sedes"
        ordering = ["-is_main", "name"]
        constraints = [models.UniqueConstraint(fields=["gym", "name"], name="unique_branch_name_per_gym")]

    def __str__(self):
        return f"{self.name} · {self.gym.name}"


class GymMember(TimeStampedModel):
    """Una persona dentro de un gimnasio, con su rol."""

    class Role(models.TextChoices):
        OWNER = "owner", "Dueño"
        ADMIN = "admin", "Administrador"
        RECEPTION = "reception", "Recepción"
        TRAINER = "trainer", "Entrenador"
        MEMBER = "member", "Socio"

    class Gender(models.TextChoices):
        FEMALE = "female", "Femenino"
        MALE = "male", "Masculino"
        OTHER = "other", "Otro"
        UNSPECIFIED = "", "Sin especificar"

    STAFF_ROLES = (Role.OWNER, Role.ADMIN, Role.RECEPTION, Role.TRAINER)
    MANAGER_ROLES = (Role.OWNER, Role.ADMIN)

    gym = models.ForeignKey(Gym, on_delete=models.CASCADE, related_name="members", verbose_name="gimnasio")
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="gym_memberships", verbose_name="usuario"
    )
    role = models.CharField("rol", max_length=10, choices=Role.choices, default=Role.MEMBER)
    code = models.CharField("código de socio", max_length=12, blank=True)
    is_active = models.BooleanField("activo", default=True)
    trainer = models.ForeignKey(
        "self",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="trainees",
        verbose_name="entrenador asignado",
        limit_choices_to={"role__in": STAFF_ROLES},
    )
    home_branch = models.ForeignKey(
        Branch, on_delete=models.SET_NULL, null=True, blank=True, related_name="home_members", verbose_name="sede"
    )
    branches = models.ManyToManyField(
        Branch, blank=True, related_name="staff", verbose_name="sedes donde trabaja",
        help_text="Solo para el equipo. Vacío: todas las sedes.",
    )
    email_notifications = models.BooleanField("recibir avisos por correo", default=True)
    show_in_ranking = models.BooleanField("aparecer en el ranking", default=True)
    height_cm = models.DecimalField("estatura (cm)", max_digits=5, decimal_places=1, null=True, blank=True)
    joined_on = models.DateField("fecha de ingreso", default=timezone.localdate)
    birth_date = models.DateField("fecha de nacimiento", null=True, blank=True)
    gender = models.CharField("género", max_length=10, choices=Gender.choices, blank=True, default="")
    id_number = models.CharField("cédula / documento", max_length=30, blank=True)
    emergency_contact = models.CharField("contacto de emergencia", max_length=120, blank=True)
    emergency_phone = models.CharField("teléfono de emergencia", max_length=30, blank=True)
    medical_notes = models.TextField("notas médicas / lesiones", blank=True)
    goals = models.TextField("objetivos", blank=True)
    weight_goal_kg = models.DecimalField("meta de peso (kg)", max_digits=5, decimal_places=1, null=True, blank=True)
    weekly_goal = models.PositiveSmallIntegerField("entrenos por semana (meta)", default=3)
    notes = models.TextField("notas internas", blank=True)

    class Meta:
        verbose_name = "persona del gimnasio"
        verbose_name_plural = "personas del gimnasio"
        ordering = ["user__first_name", "user__last_name"]
        constraints = [
            models.UniqueConstraint(fields=["gym", "user"], name="unique_member_per_gym"),
        ]
        indexes = [models.Index(fields=["gym", "role", "is_active"]), models.Index(fields=["gym", "code"])]

    def __str__(self):
        return f"{self.user.get_full_name()} · {self.gym.name} ({self.get_role_display()})"

    @property
    def is_staff(self):
        return self.role in self.STAFF_ROLES

    @property
    def is_manager(self):
        return self.role in self.MANAGER_ROLES

    def allowed_branch_ids(self):
        """Sedes que puede ver esta persona del equipo. ``None`` significa todas."""
        if not self.is_staff or self.role == self.Role.OWNER:
            return None
        ids = list(self.branches.values_list("id", flat=True))
        return ids or None

    def save(self, *args, **kwargs):
        if not self.code:
            last = (
                GymMember.objects.filter(gym=self.gym).exclude(code="").order_by("-id").values_list("code", flat=True).first()
            )
            try:
                number = int(last) + 1 if last else 1001
            except ValueError:
                number = GymMember.objects.filter(gym=self.gym).count() + 1001
            while GymMember.objects.filter(gym=self.gym, code=str(number)).exists():
                number += 1
            self.code = str(number)
        super().save(*args, **kwargs)


def _default_expiry():
    return timezone.now() + timedelta(days=14)


class Invitation(TimeStampedModel):
    member = models.ForeignKey(GymMember, on_delete=models.CASCADE, related_name="invitations")
    token = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    expires_at = models.DateTimeField(default=_default_expiry)
    accepted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        verbose_name = "invitación"
        verbose_name_plural = "invitaciones"
        ordering = ["-created_at"]

    @property
    def is_valid(self):
        return self.accepted_at is None and self.expires_at > timezone.now() and self.member.is_active

    @property
    def url(self):
        return f"{settings.FRONTEND_URL.rstrip('/')}/invitacion/{self.token}"
