"""Permisos personalizados para el sistema."""

from rest_framework import permissions


class IsOwnerOrReadOnly(permissions.BasePermission):
    """
    Permiso personalizado para permitir solo a los dueños de un objeto editarlo.
    """

    def has_object_permission(self, request, view, obj):
        # Los permisos de lectura están permitidos para cualquier solicitud GET, HEAD o OPTIONS.
        if request.method in permissions.SAFE_METHODS:
            return True

        # Los permisos de escritura solo están permitidos para el dueño del objeto.
        # Se asume que el objeto tiene un atributo 'user' o 'owner'.
        if hasattr(obj, "user"):
            return obj.user == request.user
        elif hasattr(obj, "owner"):
            return obj.owner == request.user
        return False


class IsAdminUserOrReadOnly(permissions.BasePermission):
    """
    Permiso personalizado para permitir acceso completo solo a administradores.
    """

    def has_permission(self, request, view):
        # Los permisos de lectura están permitidos para cualquier solicitud.
        if request.method in permissions.SAFE_METHODS:
            return True

        # Los permisos de escritura solo para administradores.
        return request.user and request.user.is_staff
