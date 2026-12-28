"""Resolución del gimnasio activo (multi-inquilino).

Cada petición a rutas del gimnasio indica el gimnasio con la cabecera ``X-Gym-ID``.
Si el usuario pertenece a un solo gimnasio, la cabecera es opcional.
"""

import zoneinfo

from django.utils import timezone
from rest_framework.exceptions import NotFound, PermissionDenied

from apps.gyms.models import GymMember

GYM_HEADER = "HTTP_X_GYM_ID"
BRANCH_HEADER = "HTTP_X_BRANCH_ID"


def resolve_membership(request):
    """Devuelve el GymMember del usuario para el gimnasio pedido."""
    user = request.user
    if not user or not user.is_authenticated:
        return None
    qs = GymMember.objects.select_related("gym").filter(
        user=user, is_active=True, gym__is_active=True
    )
    gym_id = request.META.get(GYM_HEADER) or request.query_params.get("gym")
    if gym_id:
        try:
            gym_id = int(gym_id)
        except (TypeError, ValueError):
            raise NotFound("Gimnasio no válido.")
        member = qs.filter(gym_id=gym_id).first()
        if member is None:
            raise PermissionDenied("No perteneces a este gimnasio.")
        return member
    memberships = list(qs[:2])
    if len(memberships) == 1:
        return memberships[0]
    if not memberships:
        raise PermissionDenied("Tu cuenta no pertenece a ningún gimnasio.")
    raise PermissionDenied("Indica el gimnasio con la cabecera X-Gym-ID.")


class GymScopedMixin:
    """Para vistas de DRF: expone ``self.gym``, ``self.membership`` y ``self.role``."""

    gym = None
    membership = None
    role = None
    branch = None

    def initial(self, request, *args, **kwargs):
        # Se resuelve el gimnasio antes de revisar permisos, que dependen del rol.
        self.perform_authentication(request)
        self._resolve_gym(request)
        super().initial(request, *args, **kwargs)

    def _resolve_gym(self, request):
        self.membership = resolve_membership(request)
        if self.membership is not None:
            self.gym = self.membership.gym
            self.role = self.membership.role
            request.gym = self.gym
            request.membership = self.membership
            self.branch = self._resolve_branch(request)
            request.branch = self.branch
            try:
                timezone.activate(zoneinfo.ZoneInfo(self.gym.timezone))
            except Exception:  # zona horaria inválida: se usa la del servidor
                timezone.deactivate()

    def _resolve_branch(self, request):
        """Sede elegida con la cabecera ``X-Branch-ID`` (o ``?branch=``). Sin sede: todas las permitidas."""
        from apps.gyms.models import Branch

        raw = request.META.get(BRANCH_HEADER) or request.query_params.get("branch")
        if not raw or raw in ("all", "0"):
            return None
        try:
            branch = Branch.objects.get(pk=int(raw), gym=self.gym)
        except (ValueError, TypeError, Branch.DoesNotExist):
            raise NotFound("Sede no válida.")
        allowed = self.membership.allowed_branch_ids()
        if allowed is not None and branch.id not in allowed:
            raise PermissionDenied("No trabajas en esta sede.")
        return branch

    def filter_by_branch(self, qs, field="branch", include_unassigned=False):
        """Limita a la sede elegida o, si no hay, a las sedes que la persona del equipo puede ver."""
        from django.db.models import Q

        if self.branch is not None:
            cond = Q(**{field: self.branch})
        else:
            allowed = self.membership.allowed_branch_ids() if self.membership else None
            if allowed is None:
                return qs
            cond = Q(**{f"{field}__in": allowed})
        if include_unassigned:
            cond |= Q(**{f"{field}__isnull": True})
        return qs.filter(cond)

    def finalize_response(self, request, response, *args, **kwargs):
        timezone.deactivate()
        return super().finalize_response(request, response, *args, **kwargs)

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context["gym"] = self.gym
        context["membership"] = self.membership
        return context

    @property
    def is_staff_role(self):
        return self.membership is not None and self.membership.is_staff

    @property
    def is_manager_role(self):
        return self.membership is not None and self.membership.is_manager
