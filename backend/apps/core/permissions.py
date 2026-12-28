"""Permisos por rol dentro del gimnasio."""

from rest_framework import permissions


def _membership(request):
    return getattr(request, "membership", None)


class IsGymMember(permissions.BasePermission):
    message = "No perteneces a este gimnasio."

    def has_permission(self, request, view):
        return _membership(request) is not None


class IsGymStaff(permissions.BasePermission):
    """Dueño, administrador o entrenador."""

    message = "Solo el equipo del gimnasio puede hacer esto."

    def has_permission(self, request, view):
        m = _membership(request)
        return m is not None and m.is_staff


class IsGymManager(permissions.BasePermission):
    """Dueño o administrador."""

    message = "Solo el dueño o un administrador puede hacer esto."

    def has_permission(self, request, view):
        m = _membership(request)
        return m is not None and m.is_manager


class IsGymOwner(permissions.BasePermission):
    message = "Solo el dueño del gimnasio puede hacer esto."

    def has_permission(self, request, view):
        m = _membership(request)
        return m is not None and m.role == "owner"


class StaffWriteMemberRead(permissions.BasePermission):
    """Lectura para cualquier miembro; escritura para el equipo."""

    def has_permission(self, request, view):
        m = _membership(request)
        if m is None:
            return False
        if request.method in permissions.SAFE_METHODS:
            return True
        return m.is_staff


class ManagerWriteMemberRead(permissions.BasePermission):
    """Lectura para cualquier miembro; escritura para dueño o administrador."""

    def has_permission(self, request, view):
        m = _membership(request)
        if m is None:
            return False
        if request.method in permissions.SAFE_METHODS:
            return True
        return m.is_manager
