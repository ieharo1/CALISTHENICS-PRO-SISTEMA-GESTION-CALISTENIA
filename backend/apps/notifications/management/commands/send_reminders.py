"""Envía los recordatorios del día a todos los gimnasios. Pensado para correr una vez al día (cron)."""

from django.core.management.base import BaseCommand

from apps.gyms.models import Gym
from apps.notifications.reminders import run_reminders


class Command(BaseCommand):
    help = "Recordatorios de vencimiento y cumpleaños, en la app y por correo."

    def handle(self, *args, **opts):
        for gym in Gym.objects.filter(is_active=True):
            counts = run_reminders(gym)
            self.stdout.write(f"{gym.name}: {counts}")
