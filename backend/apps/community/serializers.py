from django.utils import timezone
from rest_framework import serializers

from apps.core.serializers import GymScopedPrimaryKeyField
from apps.gyms.models import Branch

from .models import Post, Rating, Sponsor


class SponsorSerializer(serializers.ModelSerializer):
    tier_display = serializers.CharField(source="get_tier_display", read_only=True)
    initials = serializers.SerializerMethodField()

    class Meta:
        model = Sponsor
        fields = ["id", "name", "category", "description", "benefit", "promo_code", "website", "phone", "address", "tier",
                  "tier_display", "color", "starts_on", "ends_on", "is_active", "order", "initials"]

    def get_initials(self, obj):
        return "".join(w[0] for w in obj.name.split()[:2]).upper()

    def validate_name(self, value):
        qs = Sponsor.objects.filter(gym=self.context.get("gym"), name__iexact=value.strip())
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("Ya hay un auspiciante con ese nombre.")
        return value.strip()

    def validate(self, attrs):
        s, e = attrs.get("starts_on", getattr(self.instance, "starts_on", None)), attrs.get("ends_on", getattr(self.instance, "ends_on", None))
        if s and e and e < s:
            raise serializers.ValidationError({"ends_on": "La fecha final debe ser después de la inicial."})
        return attrs


class PostSerializer(serializers.ModelSerializer):
    branch_id = GymScopedPrimaryKeyField(source="branch", queryset=Branch.objects.all(), required=False, allow_null=True)
    sponsor_id = GymScopedPrimaryKeyField(source="sponsor", queryset=Sponsor.objects.all(), required=False, allow_null=True)
    branch_name = serializers.CharField(source="branch.name", read_only=True, default=None)
    sponsor = SponsorSerializer(read_only=True)
    kind_display = serializers.CharField(source="get_kind_display", read_only=True)
    author = serializers.CharField(source="created_by.user.get_full_name", read_only=True, default=None)
    likes = serializers.IntegerField(source="likes_count", read_only=True, default=0)
    liked = serializers.SerializerMethodField()
    going = serializers.IntegerField(source="rsvp_count", read_only=True, default=0)
    attending = serializers.SerializerMethodField()
    is_expired = serializers.SerializerMethodField()
    notify = serializers.BooleanField(write_only=True, required=False, default=True)

    class Meta:
        model = Post
        fields = ["id", "kind", "kind_display", "title", "body", "color", "pinned", "vip_only", "is_published", "promo_code",
                  "valid_until", "starts_at", "ends_at", "location", "capacity", "branch_id", "branch_name", "sponsor_id", "sponsor",
                  "author", "likes", "liked", "going", "attending", "is_expired", "notified", "notify", "created_at"]
        read_only_fields = ["id", "notified", "created_at"]

    def _me(self):
        return self.context.get("membership")

    def get_liked(self, obj):
        ids = self.context.get("liked_ids")
        return obj.id in ids if ids is not None else False

    def get_attending(self, obj):
        ids = self.context.get("rsvp_ids")
        return obj.id in ids if ids is not None else False

    def get_is_expired(self, obj):
        now = timezone.now()
        if obj.kind == Post.Kind.PROMO and obj.valid_until:
            return obj.valid_until < timezone.localdate()
        if obj.kind == Post.Kind.EVENT and obj.starts_at:
            return (obj.ends_at or obj.starts_at) < now
        return False

    def validate(self, attrs):
        kind = attrs.get("kind", getattr(self.instance, "kind", Post.Kind.NEWS))
        starts = attrs.get("starts_at", getattr(self.instance, "starts_at", None))
        ends = attrs.get("ends_at", getattr(self.instance, "ends_at", None))
        if kind == Post.Kind.EVENT and not starts:
            raise serializers.ValidationError({"starts_at": "Un evento necesita fecha y hora de inicio."})
        if starts and ends and ends <= starts:
            raise serializers.ValidationError({"ends_at": "El fin debe ser después del inicio."})
        if kind == Post.Kind.PROMO and not attrs.get("valid_until", getattr(self.instance, "valid_until", None)):
            raise serializers.ValidationError({"valid_until": "Indica hasta cuándo vale la promoción."})
        return attrs


class RatingSerializer(serializers.ModelSerializer):
    member_name = serializers.SerializerMethodField()
    target_name = serializers.SerializerMethodField()
    target_id = serializers.SerializerMethodField()

    class Meta:
        model = Rating
        fields = ["id", "target", "target_id", "target_name", "stars", "comment", "is_hidden", "member_name", "created_at", "updated_at"]

    def get_member_name(self, obj):
        u = obj.member.user
        return f"{u.first_name} {u.last_name[:1]}.".strip()

    def get_target_id(self, obj):
        return obj.gym_class_id or obj.trainer_id or obj.product_id

    def get_target_name(self, obj):
        if obj.gym_class_id:
            return obj.gym_class.name
        if obj.trainer_id:
            return obj.trainer.user.get_full_name()
        return obj.product.name if obj.product_id else ""


class RatingWriteSerializer(serializers.Serializer):
    target = serializers.ChoiceField(choices=Rating.Target.choices)
    target_id = serializers.IntegerField()
    stars = serializers.IntegerField(min_value=1, max_value=5)
    comment = serializers.CharField(required=False, allow_blank=True, max_length=500)
