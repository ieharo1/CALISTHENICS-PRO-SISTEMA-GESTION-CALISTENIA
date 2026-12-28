"""Logros, ranking, búsqueda global y primeros pasos."""

from datetime import timedelta

from django.utils import timezone

from apps.attendance.models import CheckIn
from apps.core.testing import GymTestCase
from apps.gamification.models import MemberAchievement
from apps.notifications.models import Notification


class AchievementTests(GymTestCase):
    def test_first_checkin_unlocks_and_notifies(self):
        self.give_membership(self.member)
        r = self.client_for(self.owner).post("/api/v1/checkins/", {"member_id": self.member.id}, format="json")
        self.assertEqual(r.json()["achievements"], ["Primer paso"])
        self.assertTrue(Notification.objects.filter(recipient=self.member, title="Logro desbloqueado: Primer paso").exists())
        again = self.client_for(self.owner).post("/api/v1/checkins/", {"member_id": self.member.id}, format="json")
        self.assertEqual(again.json()["achievements"], [])
        data = self.client_for(self.member).get("/api/v1/achievements/").json()
        self.assertEqual(data["unlocked"], 1)
        visit10 = next(i for i in data["items"] if i["code"] == "visit_10")
        self.assertEqual((visit10["value"], visit10["goal"], visit10["unlocked"]), (2, 10, False))
        self.assertEqual(data["month"]["visits"], 2)

    def test_staff_never_get_achievements(self):
        self.give_membership(self.trainer)
        from apps.gamification.catalog import sync

        self.assertEqual(sync(self.trainer), [])

    def test_staff_can_see_a_members_achievements_but_members_cannot_see_others(self):
        other = self.add_person("otra@test.com", "Otra", "Socia", "member")
        MemberAchievement.objects.create(gym=self.gym, member=other, code="visit_1", unlocked_at=timezone.now())
        self.assertEqual(self.client_for(self.owner).get(f"/api/v1/achievements/?member={other.id}").json()["unlocked"], 1)
        self.assertEqual(self.client_for(self.member).get(f"/api/v1/achievements/?member={other.id}").json()["unlocked"], 0)


class RankingTests(GymTestCase):
    def setUp(self):
        super().setUp()
        self.b = self.add_person("bruno@test.com", "Bruno", "Paz", "member")
        self.c = self.add_person("carla@test.com", "Carla", "Ríos", "member")
        for m, n in [(self.member, 3), (self.b, 5), (self.c, 1)]:
            for _ in range(n):
                CheckIn.objects.create(gym=self.gym, member=m, source="desk")
        CheckIn.objects.create(gym=self.gym, member=self.c, source="desk")
        CheckIn.objects.filter(member=self.c).update(checked_in_at=timezone.now() - timedelta(days=400))

    def test_member_sees_short_names_and_own_position(self):
        r = self.client_for(self.member).get("/api/v1/ranking/?metric=visits").json()
        names = [x["name"] for x in r["results"]]
        self.assertEqual(names, ["Bruno P.", "Sara Socia"])
        self.assertEqual(r["me"]["position"], 2)
        self.assertIsNone(r["results"][0]["member_id"])
        alltime = self.client_for(self.member).get("/api/v1/ranking/?metric=visits&period=all").json()
        self.assertEqual(len(alltime["results"]), 3)

    def test_staff_sees_full_names_and_member_can_hide(self):
        r = self.client_for(self.owner).get("/api/v1/ranking/").json()
        self.assertEqual(r["results"][0]["name"], "Bruno Paz")
        self.assertEqual(r["results"][0]["points"], 50)
        c = self.client_for(self.b)
        self.assertEqual(c.put("/api/v1/achievements/", {"show_in_ranking": False}, format="json").json(), {"show_in_ranking": False})
        r = self.client_for(self.owner).get("/api/v1/ranking/").json()
        self.assertNotIn("Bruno Paz", [x["name"] for x in r["results"]])
        self.assertTrue(c.get("/api/v1/ranking/").json()["hidden"])


class SearchAndSetupTests(GymTestCase):
    def test_search_respects_permissions(self):
        self.member.code = "1001"
        self.member.save()
        groups = {g["key"]: g for g in self.client_for(self.owner).get("/api/v1/gym/search/?q=Sara").json()["groups"]}
        self.assertEqual(groups["members"]["items"][0]["to"], f"/socios/{self.member.id}")
        mine = {g["key"] for g in self.client_for(self.member).get("/api/v1/gym/search/?q=Sara").json()["groups"]}
        self.assertNotIn("members", mine)
        self.assertEqual(self.client_for(self.owner).get("/api/v1/gym/search/?q=S").json()["groups"], [])

    def test_setup_checklist_and_dismiss(self):
        c = self.client_for(self.owner)
        s = c.get("/api/v1/gym/setup/").json()
        steps = {x["key"]: x["done"] for x in s["steps"]}
        self.assertTrue(steps["team"])  # dueño + admin + entrenador
        self.assertTrue(steps["members"])
        self.assertFalse(steps["profile"])
        c.patch("/api/v1/gym/settings/", {"phone": "022345678", "address": "Av. Amazonas", "opening_hours": "6:00 a 22:00"}, format="json")
        self.assertTrue({x["key"]: x["done"] for x in c.get("/api/v1/gym/setup/").json()["steps"]}["profile"])
        self.assertTrue(c.post("/api/v1/gym/setup/", {}, format="json").json()["dismissed"])
        self.assertEqual(self.client_for(self.member).get("/api/v1/gym/setup/").status_code, 403)
