"""ViewSets base con el gimnasio activo ya resuelto."""

from rest_framework import viewsets

from apps.core.permissions import IsGymMember
from apps.core.tenancy import GymScopedMixin


class GymModelViewSet(GymScopedMixin, viewsets.ModelViewSet):
    """ModelViewSet limitado al gimnasio activo.

    Las subclases definen ``model`` o ``get_base_queryset``.
    """

    permission_classes = [IsGymMember]
    model = None

    def get_base_queryset(self):
        return self.model.objects.all()

    def get_queryset(self):
        if self.gym is None:
            return self.get_base_queryset().none()
        return self.get_base_queryset().filter(gym=self.gym)

    def perform_create(self, serializer):
        serializer.save(gym=self.gym)


class GymReadOnlyViewSet(GymScopedMixin, viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsGymMember]
    model = None

    def get_base_queryset(self):
        return self.model.objects.all()

    def get_queryset(self):
        if self.gym is None:
            return self.get_base_queryset().none()
        return self.get_base_queryset().filter(gym=self.gym)
