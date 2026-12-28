from rest_framework import serializers


class GymScopedPrimaryKeyField(serializers.PrimaryKeyRelatedField):
    """PrimaryKeyRelatedField que solo acepta objetos del gimnasio activo."""

    def __init__(self, *args, gym_field="gym", **kwargs):
        self.gym_field = gym_field
        super().__init__(*args, **kwargs)

    def get_queryset(self):
        qs = super().get_queryset()
        gym = self.context.get("gym")
        if gym is None:
            return qs.none()
        return qs.filter(**{self.gym_field: gym})
