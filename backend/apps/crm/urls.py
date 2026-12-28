from django.urls import path
from rest_framework.routers import SimpleRouter

from .importer import ImportMembersView, ImportTemplateView
from .retention import NudgeView, RetentionView
from .views import LeadViewSet, PublicGymView

router = SimpleRouter()
router.register("leads", LeadViewSet, basename="lead")
urlpatterns = [
    path("public/gyms/<slug:slug>/", PublicGymView.as_view(), name="public-gym"),
    path("retention/", RetentionView.as_view(), name="retention"),
    path("retention/nudge/", NudgeView.as_view(), name="retention-nudge"),
    path("members-import/", ImportMembersView.as_view(), name="members-import"),
    path("members-import/template/", ImportTemplateView.as_view(), name="members-import-template"),
    *router.urls,
]
