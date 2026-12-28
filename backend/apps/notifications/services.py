from django.conf import settings
from django.core.mail import send_mail

from .models import EmailLog, Notification

TEST_BACKENDS = ("console", "locmem", "dummy", "filebased")


def email_mode():
    backend = settings.EMAIL_BACKEND
    return "test" if any(k in backend for k in TEST_BACKENDS) else "real"


def send_email(gym, to, subject, body, kind=""):
    """Envía un correo por el backend configurado y lo deja registrado."""
    if not to:
        return None
    status, error = "sent", ""
    try:
        send_mail(f"{gym.name}: {subject}", body, settings.DEFAULT_FROM_EMAIL, [to], fail_silently=False)
    except Exception as exc:  # el correo no debe romper la operación principal
        status, error = "failed", str(exc)[:200]
    return EmailLog.objects.create(gym=gym, to=to, subject=subject[:200], body=body, kind=kind,
                                   backend=settings.EMAIL_BACKEND.rsplit(".", 2)[-2], status=status, error=error)


def notify(recipients, *, kind, title, body="", link="", email=True, email_subject=None, email_body=None):
    """Crea una notificación para cada persona y, si quiere correos, se lo manda también por correo."""
    created = []
    for m in recipients:
        n = Notification.objects.create(gym=m.gym, recipient=m, kind=kind, title=title[:160], body=body, link=link)
        if email and m.email_notifications and m.user.email:
            send_email(m.gym, m.user.email, email_subject or title, (email_body or body or title) + _footer(m), kind)
            n.emailed = True
            n.save(update_fields=["emailed"])
        created.append(n)
    return created


def _footer(member):
    return (f"\n\n—\n{member.gym.name}\nRecibes este correo porque eres parte de {member.gym.name}. "
            "Puedes dejar de recibir correos desde tu perfil en la app.")
