"""Ayudas para dejar constancia de los cambios importantes."""

from decimal import Decimal


def _plain(value):
    if isinstance(value, Decimal):
        return str(value)
    if hasattr(value, "isoformat"):
        return value.isoformat()
    if hasattr(value, "pk"):
        return str(value)
    return value


def diff(instance, data, fields=None):
    """Cambios entre una instancia y los datos nuevos: {campo: [antes, después]}."""
    out = {}
    for key, new in data.items():
        if fields and key not in fields:
            continue
        if not hasattr(instance, key):
            continue
        old = getattr(instance, key)
        if hasattr(old, "all"):
            continue
        if _plain(old) != _plain(new):
            out[key] = [_plain(old), _plain(new)]
    return out


def audit(request, action, summary, target=None, changes=None, gym=None):
    from apps.core.models import AuditLog

    gym = gym or getattr(request, "gym", None)
    if gym is None:
        return None
    user = getattr(request, "user", None)
    return AuditLog.objects.create(
        gym=gym,
        branch=getattr(request, "branch", None),
        actor=user if user is not None and user.is_authenticated else None,
        action=action,
        target_type=target.__class__.__name__.lower() if target is not None else "",
        target_id=str(getattr(target, "pk", "") or ""),
        summary=summary[:255],
        changes=changes or {},
    )
