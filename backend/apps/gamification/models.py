from django.db import models


class MemberAchievement(models.Model):
    """Logro que un socio desbloqueó. Los logros en sí viven en ``catalog.py``."""

    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="achievements")
    member = models.ForeignKey("gyms.GymMember", on_delete=models.CASCADE, related_name="achievements")
    code = models.CharField(max_length=40)
    unlocked_at = models.DateTimeField()

    class Meta:
        ordering = ["-unlocked_at"]
        constraints = [models.UniqueConstraint(fields=["member", "code"], name="unique_member_achievement")]
