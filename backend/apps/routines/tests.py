from pathlib import Path

from django.conf import settings

from apps.core.testing import GymTestCase
from apps.routines.library import LIBRARY, MEDIA
from apps.routines.models import Exercise, Routine


def routine_payload():
    push = Exercise.objects.get(gym__isnull=True, name="Flexiones")
    pull = Exercise.objects.get(gym__isnull=True, name="Dominadas")
    return {
        "name": "Fuerza 2 días", "level": "beginner", "goal": "strength",
        "days": [
            {"name": "Empuje", "weekday": 0, "exercises": [{"exercise_id": push.id, "sets": 3, "reps_min": 8, "reps_max": 12, "rest_seconds": 90}]},
            {"name": "Tracción", "weekday": 3, "exercises": [{"exercise_id": pull.id, "sets": 4, "reps_min": 5, "reps_max": 8}]},
        ],
    }


class ExerciseLibraryTests(GymTestCase):
    def test_library_is_loaded_and_filterable(self):
        r = self.client_for(self.member).get("/api/v1/exercises/?muscle_group=core&page_size=100")
        self.assertGreaterEqual(r.json()["count"], 5)
        self.assertTrue(all(e["muscle_group"] == "core" for e in r.json()["results"]))
        self.assertTrue(r.json()["results"][0]["steps"])

    def test_library_illustrations_exist_and_are_served(self):
        names = {row[0] for row in LIBRARY}
        self.assertTrue(set(MEDIA) <= names, set(MEDIA) - names)
        folder = Path(settings.BASE_DIR).parent / "frontend" / "public" / "ejercicios"
        if folder.exists():
            for files in MEDIA.values():
                for name in files:
                    self.assertTrue((folder / name).exists(), name)
        r = self.client_for(self.member).get("/api/v1/exercises/?search=Dominadas&page_size=100")
        pull = next(e for e in r.json()["results"] if e["name"] == "Dominadas")
        self.assertEqual(pull["images"], ["/ejercicios/0087-relaxation.svg", "/ejercicios/0087-tension.svg"])
        self.assertGreaterEqual(Exercise.objects.filter(gym__isnull=True).exclude(media=[]).count(), 45)

    def test_global_exercises_are_read_only_and_custom_are_scoped(self):
        c = self.client_for(self.trainer)
        global_ex = Exercise.objects.filter(gym__isnull=True).first()
        self.assertEqual(c.patch(f"/api/v1/exercises/{global_ex.id}/", {"name": "x"}, format="json").status_code, 403)
        r = c.post("/api/v1/exercises/", {"name": "Dragon flag", "muscle_group": "core", "pattern": "core"}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertTrue(r.json()["is_custom"])
        self.assertEqual(self.client_for(self.member).post("/api/v1/exercises/", {"name": "x", "muscle_group": "core"}).status_code, 403)


class RoutineTests(GymTestCase):
    def test_create_nested_routine_and_assign(self):
        c = self.client_for(self.trainer)
        r = c.post("/api/v1/routines/", routine_payload(), format="json")
        self.assertEqual(r.status_code, 201, r.content)
        routine_id = r.json()["id"]
        self.assertEqual(len(r.json()["days"]), 2)
        self.assertEqual(r.json()["days"][1]["exercises"][0]["sets"], 4)
        # el socio no la ve hasta que se le asigna
        self.assertEqual(self.client_for(self.member).get("/api/v1/routines/").json()["count"], 0)
        r = c.post(f"/api/v1/routines/{routine_id}/assign/", {"member_ids": [self.member.id], "notes": "¡Dale!"}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(self.client_for(self.member).get("/api/v1/routines/").json()["count"], 1)
        home = self.client_for(self.member).get("/api/v1/gym/home/").json()
        self.assertEqual(home["week"]["routine"]["notes"], "¡Dale!")
        planned = [d for d in home["week"]["days"] if d["planned"]]
        self.assertEqual(len(planned), 2)

    def test_member_can_create_own_routine_but_not_edit_gym_routines(self):
        trainer_routine = self.client_for(self.trainer).post("/api/v1/routines/", routine_payload(), format="json").json()
        c = self.client_for(self.member)
        r = c.post("/api/v1/routines/", {**routine_payload(), "name": "Mía"}, format="json")
        self.assertEqual(r.status_code, 201)
        self.assertFalse(Routine.objects.get(pk=r.json()["id"]).is_template)
        self.client_for(self.trainer).post(f"/api/v1/routines/{trainer_routine['id']}/assign/", {"member_ids": [self.member.id]}, format="json")
        self.assertEqual(c.patch(f"/api/v1/routines/{trainer_routine['id']}/", {"name": "X"}, format="json").status_code, 403)

    def test_duplicate(self):
        c = self.client_for(self.trainer)
        rid = c.post("/api/v1/routines/", routine_payload(), format="json").json()["id"]
        r = c.post(f"/api/v1/routines/{rid}/duplicate/")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(r.json()["name"], "Fuerza 2 días (copia)")
        self.assertEqual(len(r.json()["days"]), 2)
