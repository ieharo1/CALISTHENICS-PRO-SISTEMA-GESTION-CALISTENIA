from django.conf import settings
from django.utils import timezone
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.access import HasPerm
from apps.core.audit import audit
from apps.core.permissions import IsGymMember
from apps.core.tenancy import GymScopedMixin
from apps.core.viewsets import GymReadOnlyViewSet

from .models import EmailLog, Notification
from .reminders import run_reminders
from .serializers import EmailLogSerializer, NotificationSerializer
from .services import email_mode


class NotificationViewSet(GymReadOnlyViewSet):
    model = Notification
    serializer_class = NotificationSerializer
    permission_classes = [IsGymMember]

    def get_base_queryset(self):
        qs = Notification.objects.filter(recipient=self.membership)
        if self.request.query_params.get("unread") == "1":
            qs = qs.filter(read_at__isnull=True)
        return qs

    def list(self, request, *args, **kwargs):
        resp = super().list(request, *args, **kwargs)
        resp.data["unread"] = Notification.objects.filter(recipient=self.membership, read_at__isnull=True).count()
        return resp

    @action(detail=True, methods=["post"])
    def read(self, request, pk=None):
        n = self.get_object()
        if not n.read_at:
            n.read_at = timezone.now()
            n.save(update_fields=["read_at"])
        return Response(NotificationSerializer(n).data)

    @action(detail=False, methods=["post"])
    def read_all(self, request):
        count = Notification.objects.filter(recipient=self.membership, read_at__isnull=True).update(read_at=timezone.now())
        return Response({"updated": count})

    @action(detail=False, methods=["get", "put"])
    def preferences(self, request):
        m = self.membership
        if request.method == "PUT":
            m.email_notifications = bool(request.data.get("email_notifications"))
            m.save(update_fields=["email_notifications", "updated_at"])
        return Response({"email_notifications": m.email_notifications, "email": m.user.email})


class EmailLogView(GymScopedMixin, APIView):
    permission_classes = [HasPerm("settings.manage")]

    def get(self, request):
        qs = EmailLog.objects.filter(gym=self.gym)[:100]
        return Response({"mode": email_mode(), "backend": settings.EMAIL_BACKEND.rsplit(".", 2)[-2],
                         "results": EmailLogSerializer(qs, many=True).data})


class RemindersView(GymScopedMixin, APIView):
    permission_classes = [HasPerm("settings.manage")]

    def post(self, request):
        counts = run_reminders(self.gym)
        total = sum(counts.values())
        audit(request, "reminders.run", f"Envió {total} recordatorios a mano", None, counts)
        return Response({**counts, "total": total})
