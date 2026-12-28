"""Ayudantes para las pruebas."""

from datetime import timedelta

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework.test import APIClient, APITestCase

from apps.gyms.models import GymMember
from apps.gyms.services import create_gym_with_owner
from apps.memberships.models import Plan, Subscription

User = get_user_model()
PASSWORD = "Clave-Segura-2026"


class GymTestCase(APITestCase):
    """Crea un gimnasio con dueño, administrador, entrenador y socio."""

    def setUp(self):
        self.owner_user = self.make_user("dueno@test.com", "Olga", "Dueña")
        self.gym = create_gym_with_owner(owner=self.owner_user, name="Gym Test")
        self.owner = self.gym.members.get(user=self.owner_user)
        self.admin = self.add_person("admin@test.com", "Ana", "Admin", "admin")
        self.trainer = self.add_person("coach@test.com", "Tito", "Coach", "trainer")
        self.member = self.add_person("socio@test.com", "Sara", "Socia", "member")
        self.plan = Plan.objects.get(gym=self.gym, name="Mensual")

    def make_user(self, email, first="Nombre", last="Apellido"):
        return User.objects.create_user(email=email, password=PASSWORD, first_name=first, last_name=last)

    def add_person(self, email, first, last, role, gym=None):
        user = self.make_user(email, first, last)
        return GymMember.objects.create(gym=gym or self.gym, user=user, role=role)

    def client_for(self, member, gym_header=True):
        client = APIClient()
        client.force_authenticate(member.user)
        if gym_header:
            client.credentials(HTTP_X_GYM_ID=str(member.gym_id))
        return client

    def give_membership(self, member, days_ago=0, plan=None, status="active"):
        plan = plan or self.plan
        start = timezone.localdate() - timedelta(days=days_ago)
        return Subscription.objects.create(
            gym=member.gym, member=member, plan=plan, start_date=start,
            end_date=start + timedelta(days=plan.duration_days - 1), price=plan.price,
            visits_limit=plan.visits_limit, status=status,
        )
