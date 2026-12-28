"""Permisos por rol, configurables por gimnasio.

Cada permiso es una clave. Los roles traen permisos por defecto y el dueño puede
cambiarlos para su gimnasio (``Gym.role_permissions``). El dueño siempre los tiene todos.
"""

from rest_framework import permissions

PERMISSIONS = [
    # (clave, grupo, etiqueta)
    ("members.view", "Socios", "Ver socios y sus fichas"),
    ("members.edit", "Socios", "Registrar y editar socios"),
    ("members.delete", "Socios", "Dar de baja socios"),
    ("checkin.desk", "Recepción", "Registrar entradas"),
    ("checkin.force", "Recepción", "Dejar pasar sin membresía vigente"),
    ("memberships.sell", "Ventas", "Vender, renovar y congelar membresías"),
    ("payments.record", "Ventas", "Registrar pagos"),
    ("payments.view", "Ventas", "Ver pagos y caja"),
    ("plans.manage", "Ventas", "Crear y editar planes"),
    ("leads.manage", "Ventas", "Prospectos y clases de prueba"),
    ("store.sell", "Tienda", "Vender en la tienda"),
    ("store.manage", "Tienda", "Productos e inventario"),
    ("invoices.manage", "Tienda", "Facturación electrónica"),
    ("classes.manage", "Entrenamiento", "Crear y editar clases"),
    ("routines.manage", "Entrenamiento", "Crear y asignar rutinas"),
    ("nutrition.manage", "Entrenamiento", "Planes de nutrición y evaluaciones"),
    ("news.manage", "Comunidad", "Novedades, promociones, eventos y auspiciantes"),
    ("reports.view", "Gestión", "Ver el panel y los reportes"),
    ("revenue.view", "Gestión", "Ver ingresos"),
    ("audit.view", "Gestión", "Ver el historial de cambios"),
    ("staff.manage", "Personal", "Fichas, horarios y sueldos del personal"),
    ("staff.attendance", "Personal", "Marcar la asistencia del personal"),
    ("team.manage", "Gestión", "Agregar al equipo y cambiar roles"),
    ("branches.manage", "Gestión", "Crear y editar sedes"),
    ("settings.manage", "Gestión", "Ajustes del gimnasio y permisos"),
]
PERMISSION_KEYS = [p[0] for p in PERMISSIONS]

_ALL = set(PERMISSION_KEYS)
DEFAULT_ROLE_PERMISSIONS = {
    "owner": _ALL,
    "admin": set(_ALL),
    "reception": {
        "members.view", "members.edit", "checkin.desk", "memberships.sell", "payments.record", "payments.view",
        "store.sell", "invoices.manage", "reports.view", "staff.attendance", "leads.manage",
    },
    "trainer": {"members.view", "checkin.desk", "classes.manage", "routines.manage", "nutrition.manage", "reports.view", "news.manage"},
    "member": set(),
}
EDITABLE_ROLES = ["admin", "reception", "trainer"]


def role_permissions(gym, role):
    if role == "owner":
        return set(_ALL)
    custom = (getattr(gym, "role_permissions", None) or {}).get(role)
    if isinstance(custom, list):
        return {p for p in custom if p in _ALL}
    return set(DEFAULT_ROLE_PERMISSIONS.get(role, set()))


def perms_for(membership):
    if membership is None or not membership.is_active:
        return set()
    cache = getattr(membership, "_perms_cache", None)
    if cache is None:
        cache = role_permissions(membership.gym, membership.role)
        membership._perms_cache = cache
    return cache


def has_perm(membership, key):
    return key in perms_for(membership)


def HasPerm(key, read_for_members=False):
    """Clase de permiso de DRF que pide la clave ``key``.

    Con ``read_for_members`` cualquier persona del gimnasio puede leer y solo quien
    tenga el permiso puede escribir.
    """

    class _HasPerm(permissions.BasePermission):
        message = "Tu rol no tiene permiso para hacer esto."

        def has_permission(self, request, view):
            m = getattr(request, "membership", None)
            if m is None:
                return False
            if read_for_members and request.method in permissions.SAFE_METHODS:
                return True
            return has_perm(m, key)

    _HasPerm.__name__ = f"HasPerm_{key.replace('.', '_')}"
    return _HasPerm
