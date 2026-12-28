from django.db.models import Avg, Count, Q
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from apps.core.access import HasPerm, has_perm
from apps.core.audit import audit
from apps.core.permissions import IsGymMember
from apps.core.viewsets import GymModelViewSet
from apps.notifications.services import notify

from .models import EventRsvp, Post, PostLike, Rating, Sponsor
from .serializers import PostSerializer, RatingSerializer, RatingWriteSerializer, SponsorSerializer
from .services import announce, rating_target


class PostViewSet(GymModelViewSet):
    model = Post
    serializer_class = PostSerializer
    filterset_fields = ["kind", "pinned", "is_published"]
    search_fields = ["title", "body"]

    def get_permissions(self):
        if self.request.method in permissions.SAFE_METHODS or self.action in ("like", "rsvp"):
            return [IsGymMember()]
        return [HasPerm("news.manage")()]

    def _manager(self):
        return has_perm(self.membership, "news.manage")

    def get_base_queryset(self):
        qs = Post.objects.select_related("branch", "sponsor", "created_by__user").annotate(
            likes_count=Count("likes", distinct=True), rsvp_count=Count("rsvps", distinct=True)).order_by("-pinned", "-created_at", "-id")
        if not self._manager():
            from apps.store.services import is_vip

            m = self.membership
            qs = qs.filter(is_published=True)
            if m.home_branch_id:
                qs = qs.filter(Q(branch__isnull=True) | Q(branch_id=m.home_branch_id))
            if not is_vip(m):
                qs = qs.filter(vip_only=False)
        elif self.branch is not None:
            qs = qs.filter(Q(branch__isnull=True) | Q(branch=self.branch))
        if self.request.query_params.get("current") == "1":
            today, now = timezone.localdate(), timezone.now()
            qs = qs.exclude(kind=Post.Kind.PROMO, valid_until__lt=today).exclude(kind=Post.Kind.EVENT, starts_at__lt=now - timezone.timedelta(hours=6))
        return qs

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        if self.membership:
            ctx["liked_ids"] = set(PostLike.objects.filter(member=self.membership).values_list("post_id", flat=True))
            ctx["rsvp_ids"] = set(EventRsvp.objects.filter(member=self.membership).values_list("post_id", flat=True))
        return ctx

    def perform_create(self, serializer):
        send = serializer.validated_data.pop("notify", True)
        post = serializer.save(gym=self.gym, created_by=self.membership)
        sent = announce(post) if send else 0
        audit(self.request, "post.create", f"Publicó {post.get_kind_display().lower()}: {post.title}" + (f" y avisó a {sent} socios" if sent else ""), post)

    def perform_update(self, serializer):
        send = serializer.validated_data.pop("notify", False)
        post = serializer.save()
        sent = announce(post) if send else 0
        audit(self.request, "post.update", f"Editó la publicación {post.title}" + (f" y avisó a {sent} socios" if sent else ""), post)

    def perform_destroy(self, instance):
        audit(self.request, "post.delete", f"Borró la publicación {instance.title}", instance)
        instance.delete()

    @action(detail=True, methods=["post"])
    def like(self, request, pk=None):
        post = self.get_object()
        like = PostLike.objects.filter(post=post, member=self.membership).first()
        if like:
            like.delete()
        else:
            PostLike.objects.create(post=post, member=self.membership)
        return Response({"liked": like is None, "likes": post.likes.count()})

    @action(detail=True, methods=["post"])
    def rsvp(self, request, pk=None):
        post = self.get_object()
        if post.kind != Post.Kind.EVENT:
            raise ValidationError({"detail": "Solo los eventos tienen inscripción."})
        current = EventRsvp.objects.filter(post=post, member=self.membership).first()
        if current:
            current.delete()
            return Response({"attending": False, "going": post.rsvps.count()})
        if post.starts_at and post.starts_at < timezone.now():
            raise ValidationError({"detail": "Este evento ya pasó."})
        if post.capacity and post.rsvps.count() >= post.capacity:
            raise ValidationError({"detail": "Ya no quedan cupos para este evento."})
        EventRsvp.objects.create(post=post, member=self.membership)
        when = timezone.localtime(post.starts_at)
        notify([self.membership], kind="event", title=f"Te inscribiste en {post.title}",
               body=f"Te esperamos el {when:%d/%m/%Y a las %H:%M}" + (f" en {post.location}." if post.location else "."), link="/novedades")
        return Response({"attending": True, "going": post.rsvps.count()})

    @action(detail=True, methods=["get"])
    def attendees(self, request, pk=None):
        if not self._manager():
            raise PermissionDenied("Solo el equipo ve la lista de inscritos.")
        post = self.get_object()
        return Response([{"id": r.member_id, "name": r.member.user.get_full_name(), "code": r.member.code, "at": r.created_at}
                         for r in post.rsvps.select_related("member__user")])


class SponsorViewSet(GymModelViewSet):
    model = Sponsor
    serializer_class = SponsorSerializer
    filterset_fields = ["tier", "is_active"]
    search_fields = ["name", "category"]

    def get_permissions(self):
        if self.request.method in permissions.SAFE_METHODS:
            return [IsGymMember()]
        return [HasPerm("news.manage")()]

    def get_base_queryset(self):
        qs = Sponsor.objects.all()
        if not has_perm(self.membership, "news.manage"):
            today = timezone.localdate()
            qs = qs.filter(is_active=True).exclude(ends_on__lt=today).exclude(starts_on__gt=today)
        return qs

    def perform_create(self, serializer):
        s = serializer.save(gym=self.gym)
        audit(self.request, "sponsor.create", f"Agregó al auspiciante {s.name}", s)

    def perform_update(self, serializer):
        s = serializer.save()
        audit(self.request, "sponsor.update", f"Editó al auspiciante {s.name}", s)

    def perform_destroy(self, instance):
        audit(self.request, "sponsor.delete", f"Quitó al auspiciante {instance.name}", instance)
        instance.delete()


class RatingViewSet(GymModelViewSet):
    model = Rating
    serializer_class = RatingSerializer
    filterset_fields = ["target", "stars", "is_hidden"]
    http_method_names = ["get", "post", "delete", "head", "options"]

    def get_permissions(self):
        if self.action in ("hide", "summary"):
            return [HasPerm("reports.view")()] if self.action == "summary" else [HasPerm("news.manage")()]
        return [IsGymMember()]

    def get_base_queryset(self):
        qs = Rating.objects.select_related("member__user", "gym_class", "trainer__user", "product")
        p = self.request.query_params
        if p.get("target") and p.get("target_id"):
            field = {"class": "gym_class_id", "trainer": "trainer_id", "product": "product_id"}.get(p["target"])
            if field:
                qs = qs.filter(**{field: p["target_id"]})
        if self.action == "destroy":
            return qs.filter(member=self.membership)
        if not has_perm(self.membership, "reports.view"):
            qs = qs.filter(Q(is_hidden=False) | Q(member=self.membership))
        if p.get("with_comment") == "1":
            qs = qs.exclude(comment="")
        return qs

    def create(self, request, *args, **kwargs):
        s = RatingWriteSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        if self.membership.is_staff:
            raise PermissionDenied("Las calificaciones las dan los socios.")
        target = rating_target(self.gym, self.membership, d["target"], d["target_id"])
        rating, created = Rating.objects.update_or_create(
            gym=self.gym, member=self.membership, target=d["target"], **target,
            defaults={"stars": d["stars"], "comment": d.get("comment", "").strip()},
        )
        return Response(RatingSerializer(rating).data, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)

    @action(detail=False, methods=["get"])
    def mine(self, request):
        rows = Rating.objects.filter(member=self.membership)
        return Response([{"target": r.target, "target_id": r.gym_class_id or r.trainer_id or r.product_id, "stars": r.stars,
                          "comment": r.comment, "id": r.id} for r in rows])

    @action(detail=True, methods=["post"])
    def hide(self, request, pk=None):
        r = Rating.objects.filter(gym=self.gym, pk=pk).first()
        if r is None:
            return Response(status=404)
        r.is_hidden = not r.is_hidden
        r.save(update_fields=["is_hidden", "updated_at"])
        audit(request, "rating.hide" if r.is_hidden else "rating.show", f"{'Ocultó' if r.is_hidden else 'Mostró'} un comentario de {r.member.user.get_full_name()}", r)
        return Response(RatingSerializer(r).data)

    @action(detail=False, methods=["get"])
    def summary(self, request):
        base = Rating.objects.filter(gym=self.gym)

        def top(field, name_field):
            rows = base.exclude(**{f"{field}__isnull": True}).values(field, name_field).annotate(avg=Avg("stars"), count=Count("id")).order_by("-avg", "-count")
            return [{"id": r[field], "name": r[name_field], "avg": round(r["avg"], 1), "count": r["count"]} for r in rows]

        trainers = base.exclude(trainer__isnull=True).values("trainer", "trainer__user__first_name", "trainer__user__last_name").annotate(avg=Avg("stars"), count=Count("id")).order_by("-avg")
        agg = base.aggregate(avg=Avg("stars"), count=Count("id"))
        dist = {r["stars"]: r["n"] for r in base.values("stars").annotate(n=Count("id"))}
        return Response({
            "avg": round(agg["avg"], 2) if agg["avg"] else None, "count": agg["count"],
            "distribution": [{"stars": s, "count": dist.get(s, 0)} for s in range(5, 0, -1)],
            "classes": [{"id": r["gym_class__name"], "name": r["gym_class__name"], "avg": round(r["avg"], 1), "count": r["count"]}
                        for r in base.exclude(gym_class__isnull=True).values("gym_class__name").annotate(avg=Avg("stars"), count=Count("id")).order_by("-avg", "-count")],
            "trainers": [{"id": t["trainer"], "name": f"{t['trainer__user__first_name']} {t['trainer__user__last_name']}", "avg": round(t["avg"], 1), "count": t["count"]} for t in trainers],
            "products": top("product", "product__name")[:8],
            "recent": RatingSerializer(base.exclude(comment="").select_related("member__user", "gym_class", "trainer__user", "product")[:12], many=True).data,
        })
