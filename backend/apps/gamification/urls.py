from django.urls import path

from .views import AchievementsView, RankingView

urlpatterns = [
    path("ranking/", RankingView.as_view(), name="ranking"),
    path("achievements/", AchievementsView.as_view(), name="achievements"),
]
