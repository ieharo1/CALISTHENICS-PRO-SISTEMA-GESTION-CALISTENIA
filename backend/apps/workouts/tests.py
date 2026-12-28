from datetime import timedelta

from django.utils import timezone

from apps.core.testing import GymTestCase
from apps.routines.models import Exercise, Routine, RoutineAssignment, RoutineDay, RoutineExercise
from apps.workouts.models import WorkoutSession
from apps.workouts.services import estimated_1rm, streaks


class WorkoutTests(GymTestCase):
    def setUp(self):
        super().setUp()
        self.bench = Exercise.objects.get(gym__isnull=True, name="Press de banca")
        routine = Routine.objects.create(gym=self.gym, name="Pecho")
        self.day = RoutineDay.objects.create(routine=routine, name="Día A", weekday=timezone.localdate().weekday())
        RoutineExercise.objects.create(day=self.day, exercise=self.bench, sets=3, reps_min=8, reps_max=10, target_weight=40)
        RoutineAssignment.objects.create(gym=self.gym, routine=routine, member=self.member, start_date=timezone.localdate())
        self.c = self.client_for(self.member)

    def _do_workout(self, weight, reps):
        r = self.c.post("/api/v1/workouts/start/", {"routine_day": self.day.id}, format="json")
        self.assertIn(r.status_code, (200, 201), r.content)
        session = r.json()
        sets = [{**s, "exercise_id": s["exercise"]["id"], "weight": weight, "reps": reps, "done": True} for s in session["sets"]]
        r = self.c.post(f"/api/v1/workouts/{session['id']}/finish/", {"sets": sets, "feeling": "great"}, format="json")
        self.assertEqual(r.status_code, 200, r.content)
        return r.json()

    def test_guided_session_prefills_plan_and_remembers_last_time(self):
        r = self.c.post("/api/v1/workouts/start/", {"routine_day": self.day.id}, format="json")
        first = r.json()
        self.assertEqual(len(first["sets"]), 3)
        self.assertEqual(first["sets"][0]["weight"], "40.00")
        self.assertEqual(first["sets"][0]["target_reps"], "8-10")
        sets = [{**s, "exercise_id": s["exercise"]["id"], "weight": "42.5", "reps": 9, "done": True} for s in first["sets"]]
        finished = self.c.post(f"/api/v1/workouts/{first['id']}/finish/", {"sets": sets}, format="json").json()
        self.assertTrue(finished["is_finished"])
        self.assertGreaterEqual(finished["duration_minutes"], 1)
        second = self.c.post("/api/v1/workouts/start/", {"routine_day": self.day.id}, format="json").json()
        self.assertEqual(second["sets"][0]["weight"], "42.50")
        self.assertEqual(second["last_time"][str(self.bench.id)]["sets"][0]["weight"], 42.5)

    def test_start_returns_open_session_instead_of_duplicating(self):
        a = self.c.post("/api/v1/workouts/start/", {"routine_day": self.day.id}, format="json").json()
        b = self.c.post("/api/v1/workouts/start/", {"routine_day": self.day.id}, format="json")
        self.assertEqual(b.status_code, 200)
        self.assertEqual(a["id"], b.json()["id"])

    def test_stats_records_and_streak(self):
        self._do_workout("50", 8)
        stats = self.c.get("/api/v1/workouts/stats/").json()
        self.assertEqual(stats["totals"]["workouts"], 1)
        self.assertEqual(stats["streak"]["weeks"], 1)
        self.assertEqual(stats["records"][0]["weight"], 50.0)
        self.assertEqual(stats["records"][0]["estimated_1rm"], estimated_1rm(50, 8))
        self.assertEqual(len(stats["heatmap"]), 365)
        history = self.c.get(f"/api/v1/exercises/{self.bench.id}/history/").json()
        self.assertEqual(history["best"]["max_weight"], 50.0)

    def test_week_streak_counts_consecutive_weeks(self):
        today = timezone.localdate()
        for weeks_ago in (0, 1, 2, 4):
            WorkoutSession.objects.create(gym=self.gym, member=self.member, title="x", date=today - timedelta(weeks=weeks_ago), finished_at=timezone.now())
        self.assertEqual(streaks(self.member, today)["weeks"], 3)

    def test_trainer_reads_member_workouts_but_other_members_cannot(self):
        self._do_workout("40", 10)
        r = self.client_for(self.trainer).get(f"/api/v1/workouts/?member={self.member.id}")
        self.assertEqual(r.json()["count"], 1)
        other = self.add_person("otro@test.com", "O", "T", "member")
        self.assertEqual(self.client_for(other).get("/api/v1/workouts/").json()["count"], 0)
        stats = self.client_for(self.trainer).get(f"/api/v1/workouts/stats/?member={self.member.id}").json()
        self.assertEqual(stats["totals"]["workouts"], 1)

    def test_epley(self):
        self.assertEqual(estimated_1rm(100, 1), 103.3)
        self.assertEqual(estimated_1rm(0, 10), 0)
