from django.contrib.auth import get_user_model
from rest_framework.test import APIClient, APITestCase

from apps.core.testing import PASSWORD, GymTestCase
from apps.gyms.models import Gym, GymMember, Invitation
from apps.memberships.models import Plan

User = get_user_model()


class RegisterGymTests(APITestCase):
    def test_register_gym_creates_owner_default_plans_and_session(self):
        r = self.client.post("/api/v1/auth/register-gym/", {
            "gym_name": "Barras del Sur", "first_name": "Lía", "last_name": "Paz",
            "email": "LIA@Correo.com", "password": PASSWORD, "city": "Cuenca",
        }, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        body = r.json()
        self.assertIn("access", body["tokens"])
        self.assertEqual(body["user"]["email"], "lia@correo.com")
        self.assertEqual(body["memberships"][0]["role"], "owner")
        gym = Gym.objects.get(name="Barras del Sur")
        self.assertEqual(gym.slug, "barras-del-sur")
        self.assertEqual(Plan.objects.filter(gym=gym).count(), 4)

    def test_duplicate_email_and_weak_password_are_rejected(self):
        User.objects.create_user(email="ya@existe.com", password=PASSWORD)
        r = self.client.post("/api/v1/auth/register-gym/", {
            "gym_name": "X", "first_name": "A", "email": "ya@existe.com", "password": PASSWORD,
        }, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("Ya existe una cuenta", r.json()["message"])
        r = self.client.post("/api/v1/auth/register-gym/", {
            "gym_name": "X", "first_name": "A", "email": "nuevo@x.com", "password": "12345678",
        }, format="json")
        self.assertEqual(r.status_code, 400)


class LoginTests(GymTestCase):
    def test_login_with_email_case_insensitive(self):
        r = APIClient().post("/api/v1/auth/login/", {"email": "SOCIO@test.com", "password": PASSWORD}, format="json")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()["memberships"][0]["gym"]["name"], "Gym Test")

    def test_wrong_password(self):
        r = APIClient().post("/api/v1/auth/login/", {"email": "socio@test.com", "password": "mala"}, format="json")
        self.assertEqual(r.status_code, 401)
        self.assertEqual(r.json()["message"], "Correo o contraseña incorrectos.")

    def test_me_returns_memberships(self):
        r = self.client_for(self.trainer).get("/api/v1/auth/me/")
        self.assertEqual(r.json()["memberships"][0]["role"], "trainer")


class JoinAndInviteTests(GymTestCase):
    def test_join_with_gym_code(self):
        r = APIClient().post("/api/v1/auth/join/", {
            "code": self.gym.join_code.lower(), "first_name": "Nuevo", "email": "nuevo@test.com", "password": PASSWORD,
        }, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertTrue(GymMember.objects.filter(gym=self.gym, user__email="nuevo@test.com", role="member").exists())

    def test_join_blocked_when_gym_disables_self_signup(self):
        self.gym.allow_self_signup = False
        self.gym.save()
        r = APIClient().post("/api/v1/auth/join/", {
            "code": self.gym.join_code, "first_name": "N", "email": "n@test.com", "password": PASSWORD,
        }, format="json")
        self.assertEqual(r.status_code, 400)

    def test_invited_member_sets_password_and_logs_in(self):
        r = self.client_for(self.admin).post("/api/v1/gym/members/", {
            "first_name": "Inés", "last_name": "Vera", "email": "ines@test.com",
        }, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        url = r.json()["invitation"]["url"]
        token = url.rsplit("/", 1)[-1]
        preview = APIClient().get(f"/api/v1/auth/invite/{token}/")
        self.assertEqual(preview.json()["gym"]["name"], "Gym Test")
        r = APIClient().post("/api/v1/auth/accept-invite/", {"token": token, "password": PASSWORD}, format="json")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertTrue(User.objects.get(email="ines@test.com").check_password(PASSWORD))
        again = APIClient().post("/api/v1/auth/accept-invite/", {"token": token, "password": PASSWORD}, format="json")
        self.assertEqual(again.status_code, 400)
        self.assertIsNotNone(Invitation.objects.get(token=token).accepted_at)

    def test_change_password(self):
        c = self.client_for(self.member)
        r = c.post("/api/v1/auth/change-password/", {"old_password": PASSWORD, "new_password": "Otra-Clave-Mejor-9"}, format="json")
        self.assertEqual(r.status_code, 200, r.content)
