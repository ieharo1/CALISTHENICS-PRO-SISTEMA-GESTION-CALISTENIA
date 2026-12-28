"""Prospectos: personas interesadas, su clase de prueba y el seguimiento hasta que se inscriben."""

from django.conf import settings
from django.db import models

from apps.core.models import TimeStampedModel


class Lead(TimeStampedModel):
    class Status(models.TextChoices):
        NEW = "new", "Nuevo"
        CONTACTED = "contacted", "Contactado"
        TRIAL = "trial", "Clase de prueba agendada"
        TRIAL_DONE = "trial_done", "Vino a la prueba"
        WON = "won", "Se inscribió"
        LOST = "lost", "Perdido"

    class Source(models.TextChoices):
        WALK_IN = "walk_in", "Llegó al gimnasio"
        INSTAGRAM = "instagram", "Instagram"
        FACEBOOK = "facebook", "Facebook"
        TIKTOK = "tiktok", "TikTok"
        REFERRAL = "referral", "Referido por un socio"
        WEB = "web", "Formulario web"
        WHATSAPP = "whatsapp", "WhatsApp"
        OTHER = "other", "Otro"

    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="leads")
    branch = models.ForeignKey("gyms.Branch", on_delete=models.SET_NULL, null=True, blank=True, related_name="leads")
    first_name = models.CharField("nombre", max_length=80)
    last_name = models.CharField("apellido", max_length=80, blank=True)
    phone = models.CharField("teléfono", max_length=30, blank=True)
    email = models.EmailField("correo", blank=True)
    source = models.CharField("cómo nos conoció", max_length=20, choices=Source.choices, default=Source.WALK_IN)
    referred_by = models.ForeignKey("gyms.GymMember", on_delete=models.SET_NULL, null=True, blank=True, related_name="referrals")
    goal = models.CharField("objetivo", max_length=200, blank=True)
    interest = models.ForeignKey("memberships.Plan", on_delete=models.SET_NULL, null=True, blank=True, related_name="leads",
                                 verbose_name="plan que le interesa")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.NEW)
    assigned_to = models.ForeignKey("gyms.GymMember", on_delete=models.SET_NULL, null=True, blank=True, related_name="assigned_leads")
    trial_class = models.ForeignKey("classes.GymClass", on_delete=models.SET_NULL, null=True, blank=True, related_name="trial_leads")
    trial_date = models.DateField("día de la prueba", null=True, blank=True)
    next_follow_up = models.DateField("próximo seguimiento", null=True, blank=True)
    lost_reason = models.CharField("motivo", max_length=200, blank=True)
    notes = models.TextField("notas", blank=True)
    member = models.OneToOneField("gyms.GymMember", on_delete=models.SET_NULL, null=True, blank=True, related_name="lead")
    won_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        verbose_name = "prospecto"
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return self.full_name

    @property
    def full_name(self):
        return f"{self.first_name} {self.last_name}".strip()


class LeadActivity(models.Model):
    class Kind(models.TextChoices):
        CALL = "call", "Llamada"
        WHATSAPP = "whatsapp", "WhatsApp"
        EMAIL = "email", "Correo"
        VISIT = "visit", "Visita"
        NOTE = "note", "Nota"
        STATUS = "status", "Cambio de estado"

    lead = models.ForeignKey(Lead, on_delete=models.CASCADE, related_name="activities")
    kind = models.CharField(max_length=10, choices=Kind.choices, default=Kind.NOTE)
    text = models.TextField()
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]


class MemberNudge(models.Model):
    """Mensaje de retención que el gimnasio le mandó a un socio (lo extrañamos, renueva, vuelve)."""

    class Kind(models.TextChoices):
        MISS_YOU = "miss_you", "Te extrañamos"
        RENEW = "renew", "Renueva tu plan"
        WIN_BACK = "win_back", "Vuelve con nosotros"

    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="nudges")
    member = models.ForeignKey("gyms.GymMember", on_delete=models.CASCADE, related_name="nudges")
    kind = models.CharField(max_length=10, choices=Kind.choices)
    message = models.TextField(blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
