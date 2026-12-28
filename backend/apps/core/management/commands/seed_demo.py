"""Crea un gimnasio de ejemplo con datos realistas para demos y capturas.

    python manage.py seed_demo            # crea el gimnasio demo si no existe
    python manage.py seed_demo --reset    # lo borra y lo vuelve a crear
"""

import random
from datetime import datetime, time, timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from apps.attendance.models import CheckIn
from apps.classes.models import ClassBooking, GymClass
from apps.core.models import AuditLog
from apps.gyms.models import Branch, Gym, GymMember
from apps.classes.models import ClassBooking as Booking
from apps.community.models import EventRsvp, Post, PostLike, Rating, Sponsor
from apps.invoicing.models import InvoiceSettings
from apps.notifications.models import Notification
from apps.notifications.reminders import run_reminders
from apps.store.models import OrderItem
from apps.invoicing.services import invoice_order, invoice_payment
from apps.memberships.models import GuestPass
from apps.nutrition.models import Meal, NutritionPlan
from apps.staff.models import Employee, Shift, TimeEntry
from apps.staff.services import late_minutes
from apps.store.models import Order, Product
from apps.store.services import create_order, move_stock
from apps.gyms.services import create_gym_with_owner
from apps.memberships.models import Payment, Plan, Subscription
from apps.progress.models import BodyMeasurement
from apps.routines.models import Exercise, Routine, RoutineAssignment, RoutineDay, RoutineExercise
from apps.workouts.models import WorkoutSession
from apps.workouts.services import start_session

User = get_user_model()


def make_cedula(rng):
    """Cédula ecuatoriana con dígito verificador válido (números de ejemplo)."""
    base = f"{rng.choice([17, 17, 17, 9, 1, 18]):02d}{rng.randint(0, 5)}{rng.randint(0, 999999):06d}"
    total = 0
    for i, ch in enumerate(base):
        n = int(ch) * (2 if i % 2 == 0 else 1)
        total += n - 9 if n > 9 else n
    return base + str((10 - total % 10) % 10)
PASSWORD = "demo12345"
GYM_NAME = "Fuerza Urbana"

FIRST = ["Andrea", "Carlos", "Valeria", "Mateo", "Camila", "Sebastián", "Daniela", "Diego", "Sofía", "Javier",
         "Lucía", "Andrés", "Paula", "Nicolás", "Gabriela", "Martín", "Isabella", "Joaquín", "Mariana", "Tomás",
         "Fernanda", "Emilio", "Renata", "Felipe", "Antonella", "Gabriel", "Victoria", "Samuel", "Emilia", "Bruno",
         "Josefina", "Lorenzo", "Abril", "Esteban", "Julieta", "Ignacio", "Carla", "Pablo", "Ana", "Luis"]
LAST = ["Vásquez", "Mora", "Paredes", "Zambrano", "Cedeño", "Guerrero", "Andrade", "Salazar", "Ortiz", "Montalvo",
        "Rivas", "Cevallos", "Bravo", "Espinoza", "Herrera", "Molina", "Torres", "Jaramillo", "Villacís", "Arias"]

ROUTINES = [
    {
        "name": "Calistenia base · 3 días",
        "description": "Fuerza con el peso del cuerpo: empuje, tracción y piernas. Ideal para los primeros meses.",
        "level": "beginner", "goal": "strength", "weeks": 6,
        "days": [
            ("Empuje", 0, [("Flexiones", 4, 8, 12, 90), ("Fondos en banco", 3, 10, 12, 75), ("Flexiones en pica", 3, 6, 10, 90), ("Plancha", 3, 30, 45, 60)]),
            ("Tracción", 2, [("Remo invertido", 4, 8, 12, 90), ("Dominadas negativas", 3, 4, 6, 120), ("Curl de bíceps", 3, 10, 12, 60), ("Hollow body", 3, 20, 30, 60)]),
            ("Piernas y core", 4, [("Sentadilla", 4, 15, 20, 75), ("Zancadas", 3, 10, 12, 75), ("Puente de glúteo", 3, 12, 15, 60), ("Elevaciones de piernas colgado", 3, 8, 12, 75)]),
        ],
    },
    {
        "name": "Hipertrofia · Push Pull Legs",
        "description": "Cuatro días para ganar masa muscular combinando calistenia y pesos libres.",
        "level": "intermediate", "goal": "hypertrophy", "weeks": 8,
        "days": [
            ("Push · pecho y hombros", 0, [("Press de banca", 4, 6, 10, 120), ("Fondos en paralelas", 3, 8, 12, 90), ("Press militar con mancuernas", 3, 8, 12, 90), ("Flexiones diamante", 3, 10, 15, 60)]),
            ("Pull · espalda y bíceps", 1, [("Dominadas", 4, 6, 10, 120), ("Remo con mancuerna", 3, 8, 12, 90), ("Remo invertido", 3, 10, 12, 75), ("Curl de bíceps", 3, 10, 12, 60)]),
            ("Legs · piernas", 3, [("Sentadilla con barra", 4, 6, 10, 150), ("Peso muerto rumano", 3, 8, 10, 120), ("Sentadilla búlgara", 3, 8, 12, 90), ("Hip thrust", 3, 10, 12, 90)]),
            ("Full · fuerza y core", 5, [("Dominadas supinas", 3, 6, 10, 120), ("Flexiones arqueras", 3, 5, 8, 90), ("Swing con pesa rusa", 4, 15, 20, 60), ("Toes to bar", 3, 6, 10, 75)]),
        ],
    },
    {
        "name": "Quema total · circuito",
        "description": "Circuitos cortos e intensos para bajar grasa y ganar resistencia.",
        "level": "beginner", "goal": "fat_loss", "weeks": 4,
        "days": [
            ("Circuito A", 1, [("Burpees", 4, 10, 12, 45), ("Sentadilla con salto", 4, 12, 15, 45), ("Mountain climbers", 4, 30, 40, 45), ("Plancha lateral", 3, 25, 30, 30)]),
            ("Circuito B", 3, [("Saltos de cuerda", 5, 45, 60, 45), ("Swing con pesa rusa", 4, 15, 20, 45), ("Flexiones inclinadas", 4, 10, 15, 45), ("Crunch abdominal", 3, 15, 20, 30)]),
        ],
    },
]

CLASSES = [
    ("Calistenia inicial", 0, "07:00", 60, 16, "#22C55E"), ("Funcional", 0, "18:30", 50, 20, "#F97316"),
    ("Movilidad", 1, "08:00", 45, 14, "#06B6D4"), ("Calistenia avanzada", 1, "19:00", 60, 12, "#A855F7"),
    ("Funcional", 2, "18:30", 50, 20, "#F97316"), ("HIIT", 2, "06:30", 40, 18, "#EF4444"),
    ("Calistenia inicial", 3, "07:00", 60, 16, "#22C55E"), ("Handstand lab", 3, "19:00", 60, 10, "#EAB308"),
    ("HIIT", 4, "18:00", 40, 18, "#EF4444"), ("Open box", 5, "09:00", 90, 25, "#3B82F6"),
    ("Movilidad", 6, "09:00", 45, 14, "#06B6D4"), ("Open box", 6, "10:30", 90, 25, "#3B82F6"),
]


class Command(BaseCommand):
    help = "Crea el gimnasio de ejemplo «Fuerza Urbana» con socios, pagos, asistencias y entrenos."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Borra el gimnasio demo y lo crea de nuevo.")

    @transaction.atomic
    def handle(self, *args, reset=False, **opts):
        rng = random.Random(42)
        existing = Gym.objects.filter(slug="fuerza-urbana").first()
        if existing and not reset:
            self.stdout.write(self.style.WARNING("El gimnasio demo ya existe. Usa --reset para recrearlo."))
            return
        if existing:
            emails = list(existing.members.values_list("user__email", flat=True))
            # primero lo que está protegido contra borrados en cascada
            WorkoutSession.objects.filter(gym=existing).delete()
            Routine.objects.filter(gym=existing).delete()
            Payment.objects.filter(gym=existing).delete()
            Subscription.objects.filter(gym=existing).delete()
            Order.objects.filter(gym=existing).delete()
            existing.delete()
            User.objects.filter(email__in=emails, gym_memberships__isnull=True).delete()

        today = timezone.localdate()
        owner = self._user("dueno@demo.com", "Ricardo", "Almeida", "0991234567")
        gym = create_gym_with_owner(owner=owner, name=GYM_NAME, city="Quito", country="Ecuador", phone="02 600 1234")
        gym.slug = "fuerza-urbana"
        gym.address = "Av. República de El Salvador N34-12"
        gym.whatsapp = "0991234567"
        gym.opening_hours = "Lun a Vie 6:00–22:00 · Sáb y Dom 8:00–14:00"
        gym.brand_color = "#F97316"
        gym.join_code = "FUERZA"
        gym.save()
        owner_m = gym.members.get(user=owner)
        owner_m.joined_on = today - timedelta(days=400)
        owner_m.save()

        # Dos sedes: la principal en La Carolina y una segunda en Cumbayá
        carolina = Branch.objects.get(gym=gym, is_main=True)
        carolina.name, carolina.address, carolina.city = "La Carolina", "Av. República de El Salvador N34-12", "Quito"
        carolina.phone, carolina.opening_hours, carolina.capacity, carolina.color = "02 600 1234", "Lun a Vie 6:00 a 22:00 · Sáb y Dom 8:00 a 14:00", 120, "#F97316"
        carolina.save()
        cumbaya = Branch.objects.create(gym=gym, name="Cumbayá", address="Av. Interoceánica km 12, Plaza del Rancho", city="Quito",
                                        phone="02 289 5566", opening_hours="Lun a Vie 6:00 a 21:00 · Sáb 8:00 a 13:00", capacity=80, color="#22C55E")

        admin = GymMember.objects.create(gym=gym, user=self._user("recepcion@demo.com", "Karla", "Ruiz", "0987654321"), role="reception", joined_on=today - timedelta(days=300))
        admin.branches.set([carolina])
        reception2 = GymMember.objects.create(gym=gym, user=self._user("recepcion.cumbaya@demo.com", "Pedro", "Lasso", "0983334455"), role="reception", joined_on=today - timedelta(days=90))
        reception2.branches.set([cumbaya])
        GymMember.objects.create(gym=gym, user=self._user("admin@demo.com", "Sofía", "Andrade", "0986667788"), role="admin", joined_on=today - timedelta(days=360))
        coach1 = GymMember.objects.create(gym=gym, user=self._user("entrenador@demo.com", "Diego", "Benítez", "0981112233"), role="trainer", joined_on=today - timedelta(days=380))
        coach2 = GymMember.objects.create(gym=gym, user=self._user("coach.maria@demo.com", "María", "Castillo", "0984445566"), role="trainer", joined_on=today - timedelta(days=200))
        coach2.branches.set([cumbaya])
        coaches = [coach1, coach2]

        plans = {p.name: p for p in Plan.objects.filter(gym=gym)}
        Plan.objects.filter(pk=plans["Mensual"].pk).update(color="#F97316")
        Plan.objects.filter(pk=plans["Trimestral"].pk).update(color="#22C55E")
        Plan.objects.filter(pk=plans["Anual"].pk).update(color="#A855F7")
        Plan.objects.filter(pk=plans["Pase diario"].pk).update(color="#06B6D4")
        plans["Pack 12 clases"] = Plan.objects.create(gym=gym, name="Pack 12 clases", price=Decimal("45.00"), duration_days=45, visits_limit=12, color="#EAB308", order=4, description="Doce visitas para usar en 45 días.")
        vip = Plan.objects.create(gym=gym, name="VIP Black", price=Decimal("95.00"), duration_days=30, color="#FBBF24", order=5, is_vip=True,
                                  description="Todo incluido en las dos sedes.",
                                  perks="Toalla y casillero propio\nUn invitado gratis al mes\nReserva de clases 48 horas antes\nEvaluación con nutrición cada mes")
        local = Plan.objects.create(gym=gym, name="Mensual Cumbayá", price=Decimal("25.00"), duration_days=30, color="#14B8A6", order=6,
                                    description="Solo para la sede Cumbayá.")
        local.branches.set([cumbaya])
        plans = {p.name: p for p in Plan.objects.filter(gym=gym)}

        for i, (name, weekday, start, duration, cap, color) in enumerate(CLASSES):
            branch = carolina if i % 3 != 2 else cumbaya
            GymClass.objects.create(gym=gym, name=name, weekday=weekday, start_time=time.fromisoformat(start), duration_minutes=duration,
                                    capacity=cap, color=color, trainer=coach2 if branch == cumbaya else rng.choice(coaches), branch=branch,
                                    room=rng.choice(["Sala 1", "Zona de barras", "Sala 2"]))

        # la rutina de la socia demo se corre para que siempre haya un entreno "de hoy"
        routines = [self._routine(gym, coach1, data, shift=today.weekday() if i == 1 else 0) for i, data in enumerate(ROUTINES)]

        # Socio principal con historial completo
        star = GymMember.objects.create(
            gym=gym, user=self._user("socio@demo.com", "Valeria", "Montalvo", "0995556677"), role="member", trainer=coach1,
            joined_on=today - timedelta(days=150), birth_date=today.replace(year=today.year - 27), gender="female",
            goals="Lograr 10 dominadas seguidas y bajar a 62 kg.", weight_goal_kg=Decimal("62.0"), weekly_goal=4,
            emergency_contact="Jorge Montalvo", emergency_phone="0991110000", home_branch=carolina, height_cm=Decimal("165.0"),
            id_number="1713175071",
        )
        self._sell(gym, star, plans["Trimestral"], today - timedelta(days=150), owner, rng, paid=True)
        self._sell(gym, star, plans["Trimestral"], today - timedelta(days=102), owner, rng, paid=True)
        self._sell(gym, star, plans["VIP Black"], today - timedelta(days=12), owner, rng, paid=True)
        members = [star]

        used = {("Valeria", "Montalvo")}
        for i in range(46):
            while True:
                fn, ln = rng.choice(FIRST), rng.choice(LAST)
                if (fn, ln) not in used:
                    used.add((fn, ln))
                    break
            joined = today - timedelta(days=rng.randint(3, 330))
            email = f"{fn.lower()}.{ln.lower()}{i}@correo.com".replace("á", "a").replace("é", "e").replace("í", "i").replace("ó", "o").replace("ú", "u")
            gender = rng.choice(["female", "male"])
            home = carolina if rng.random() < 0.6 else cumbaya
            m = GymMember.objects.create(
                gym=gym, user=self._user(email, fn, ln, f"09{rng.randint(10000000, 99999999)}"), role="member",
                trainer=rng.choice(coaches + [None]), joined_on=joined, gender=gender, home_branch=home, id_number=make_cedula(rng),
                weekly_goal=rng.choice([2, 3, 3, 4, 5]),
                height_cm=Decimal(str(rng.randint(152, 172) if gender == "female" else rng.randint(165, 190))),
                birth_date=today.replace(year=today.year - rng.randint(19, 52), day=min(today.day, 28)) - timedelta(days=rng.randint(0, 300)),
            )
            members.append(m)
            self._history(gym, m, plans, joined, today, owner, rng, home=home, vip=vip if i % 9 == 0 else None, local=local)

        # Asistencias de los últimos 60 días con horas pico realistas
        hours = [6, 6, 7, 7, 7, 8, 9, 12, 13, 17, 18, 18, 18, 19, 19, 19, 20, 20, 21]
        for m in members:
            freq = rng.choice([0.15, 0.25, 0.35, 0.5, 0.6])
            for d in range(60, -1, -1):
                day = today - timedelta(days=d)
                if rng.random() > (freq * 0.5 if day.weekday() == 6 else freq):
                    continue
                if not m.subscriptions.filter(start_date__lte=day, end_date__gte=day).exclude(status="cancelled").exists():
                    continue
                if day == today and rng.random() > 0.7:
                    continue
                at = timezone.make_aware(datetime.combine(day, time(rng.choice(hours), rng.randint(0, 59))))
                if at > timezone.now():
                    continue
                where = m.home_branch
                sub = m.subscriptions.filter(start_date__lte=day, end_date__gte=day).exclude(status="cancelled").first()
                if rng.random() < 0.12 and not sub.plan.branches.exists():
                    where = cumbaya if where == carolina else carolina
                CheckIn.objects.create(gym=gym, member=m, checked_in_at=at, branch=where, source=rng.choice(["desk", "qr", "qr", "app"]),
                                       recorded_by=admin.user if where == carolina else reception2.user)

        # Reservas de clases de esta semana
        monday = today - timedelta(days=today.weekday())
        for c in GymClass.objects.filter(gym=gym):
            day = monday + timedelta(days=c.weekday)
            for m in rng.sample(members, min(len(members), rng.randint(4, c.capacity))):
                ClassBooking.objects.get_or_create(gym=gym, gym_class=c, member=m, date=day,
                                                   defaults={"status": "attended" if day < today else "booked"})

        # la socia demo fue a varias clases esta semana, para que pueda calificarlas
        for c in GymClass.objects.filter(gym=gym, branch=carolina).order_by("weekday", "start_time"):
            day = today - timedelta(days=((today.weekday() - c.weekday) % 7) or 7)
            ClassBooking.objects.update_or_create(gym=gym, gym_class=c, member=star, date=day, defaults={"status": "attended"})

        # Rutinas asignadas y entrenamientos
        RoutineAssignment.objects.create(gym=gym, routine=routines[1], member=star, assigned_by=coach1.user, start_date=today - timedelta(days=84),
                                         notes="Valeria, sube 2,5 kg cuando completes todas las series con buena técnica. ¡Vamos por esas 10 dominadas!")
        self._train(star, routines[1], today, rng, weeks=12, base_weight=1.0)
        self._weights(gym, star, today, rng, start=68.4, end=64.1, days=150)
        self._nutrition(gym, star, coach1, "lose", 1750)
        for m in members[1:9]:
            self._nutrition(gym, m, rng.choice(coaches), rng.choice(["lose", "maintain", "gain"]), rng.choice([1900, 2200, 2500, 2800]))
        self._audit(gym, owner, admin, reception2, members, carolina, cumbaya, rng)
        self._store(gym, members, star, admin, reception2, carolina, cumbaya, today, rng)
        self._staff(gym, admin, reception2, coach1, coach2, carolina, cumbaya, today, rng)
        GuestPass.objects.create(gym=gym, member=star, guest_name="Daniela Ruiz", guest_id_number=make_cedula(rng), date=today - timedelta(days=35),
                                 used_at=timezone.now() - timedelta(days=35), used_branch=carolina)
        GuestPass.objects.create(gym=gym, member=star, guest_name="Martín Vega", date=today + timedelta(days=2))
        self._community(gym, owner_m, coach1, members, star, carolina, cumbaya, today, rng)
        self._crm(gym, owner_m, admin, coach1, members, star, plans, carolina, cumbaya, today, rng)
        self._medals(gym, members, star, rng)
        Gym.objects.filter(pk=gym.pk).update(setup_dismissed_at=timezone.now())
        for m in members[1:14]:
            r = rng.choice(routines)
            RoutineAssignment.objects.create(gym=gym, routine=r, member=m, assigned_by=rng.choice(coaches).user, start_date=today - timedelta(days=rng.randint(10, 50)))
            self._train(m, r, today, rng, weeks=rng.randint(2, 6), base_weight=rng.uniform(0.7, 1.2))
            self._weights(gym, m, today, rng, start=rng.uniform(62, 95), end=None, days=60)

        self.stdout.write(self.style.SUCCESS(
            f"Gimnasio demo listo: {GYM_NAME} (sedes La Carolina y Cumbayá). Entra con dueno@demo.com, admin@demo.com, "
            f"recepcion@demo.com, recepcion.cumbaya@demo.com, entrenador@demo.com "
            f"o socio@demo.com y la contraseña {PASSWORD}. Código para socios: FUERZA"
        ))

    def _crm(self, gym, owner, reception, coach, members, star, plans, carolina, cumbaya, today, rng):
        """Prospectos en el embudo, una clase llena con lista de espera y avisos de retención."""
        from apps.classes.models import WaitlistEntry
        from apps.crm.models import Lead, LeadActivity, MemberNudge

        klasses = list(GymClass.objects.filter(gym=gym, is_active=True))

        def trial_for(branch, days_ahead):
            options = [c for c in klasses if c.branch_id in (branch.id, None)]
            c = rng.choice(options)
            day = today + timedelta(days=((c.weekday - today.weekday()) % 7) or 7)
            if days_ahead < 0:
                day -= timedelta(days=7)
            return c, day

        people = [
            # nombre, apellido, fuente, estado, días desde que llegó, objetivo, sede
            ("Camila", "Ortega", "instagram", "new", 0, "Bajar 5 kg antes de la playa", carolina),
            ("Joaquín", "Paredes", "web", "new", 1, "Mi primera dominada", cumbaya),
            ("Fernanda", "Ibarra", "tiktok", "new", 2, "Tonificar y ganar fuerza", carolina),
            ("Martina", "Zambrano", "whatsapp", "contacted", 4, "Entrenar con amigas en la mañana", carolina),
            ("Sebastián", "Cevallos", "referral", "contacted", 6, "Volver a entrenar después de una lesión", cumbaya),
            ("Doménica", "Arias", "facebook", "contacted", 9, "Bajar de peso", carolina),
            ("Nicolás", "Villacís", "instagram", "trial", 3, "Aprender handstand", carolina),
            ("Paula", "Granda", "walk_in", "trial", 5, "Mejorar postura", cumbaya),
            ("Esteban", "Rivas", "web", "trial", 7, "Ganar masa muscular", carolina),
            ("Antonella", "Cruz", "referral", "trial_done", 8, "Front lever algún día", carolina),
            ("Mateo", "Salgado", "instagram", "trial_done", 11, "Ponerse en forma para el trabajo", cumbaya),
            ("Gabriela", "Endara", "walk_in", "lost", 21, "Bajar de peso", carolina),
            ("Tomás", "Haro", "facebook", "lost", 27, "Ganar fuerza", cumbaya),
            ("Renata", "Freire", "tiktok", "lost", 33, "Flexibilidad", carolina),
        ]
        lost_reasons = ["Horarios no le sirven", "Precio", "Se fue a otro gimnasio"]
        staff = [owner, reception, coach]
        for i, (fn, ln, source, status, ago, goal, branch) in enumerate(people):
            created = timezone.now() - timedelta(days=ago, hours=rng.randint(1, 9))
            lead = Lead.objects.create(
                gym=gym, branch=branch, first_name=fn, last_name=ln, phone=f"09{rng.randint(60000000, 99999999)}",
                email=f"{fn.lower()}.{ln.lower()}@correo.com".replace("á", "a").replace("é", "e").replace("í", "i").replace("ó", "o"),
                source=source, goal=goal, status=status, assigned_to=staff[i % 3], interest=rng.choice([plans["Mensual"], plans["Trimestral"], None]),
                referred_by=rng.choice(members[:20]) if source == "referral" else None,
            )
            log = [("status", f"Registrado como prospecto ({lead.get_source_display()})", created)]
            if status != "new":
                log.append(("whatsapp", rng.choice(["Le mandé horarios y precios. Pregunta por las clases de la mañana.",
                                                     "Respondió rápido, quiere probar esta semana.",
                                                     "Le conté de la clase gratis, quedó en confirmar."]), created + timedelta(hours=5)))
            if status in ("trial", "trial_done"):
                c, day = trial_for(branch, -1 if status == "trial_done" else 1)
                lead.trial_class, lead.trial_date = c, day
                log.append(("status", "Contactado → Clase de prueba agendada", created + timedelta(days=1)))
            if status == "trial_done":
                log.append(("status", "Clase de prueba agendada → Vino a la prueba", timezone.now() - timedelta(days=rng.randint(1, 3))))
                log.append(("note", "Le gustó mucho la clase. Quiere el trimestral si le hacemos precio.", timezone.now() - timedelta(days=1)))
            if status == "lost":
                lead.lost_reason = lost_reasons[i % 3]
                log.append(("call", "No contestó dos veces.", created + timedelta(days=3)))
                log.append(("status", f"Contactado → Perdido: {lead.lost_reason}", created + timedelta(days=8)))
            if status in ("new", "contacted", "trial_done"):
                lead.next_follow_up = today + timedelta(days=rng.choice([-2, -1, 0, 0, 1, 2])) if status != "new" else today
            elif status == "trial":
                lead.next_follow_up = lead.trial_date
            lead.save()
            Lead.objects.filter(pk=lead.pk).update(created_at=created)
            for kind, text, at in log:
                a = LeadActivity.objects.create(lead=lead, kind=kind, text=text, created_by=staff[i % 3].user)
                LeadActivity.objects.filter(pk=a.pk).update(created_at=at)
        # los socios nuevos de este mes llegaron como prospectos
        recent = [m for m in members if m.joined_on >= today - timedelta(days=30) and not hasattr(m, "lead")][:7]
        for j, m in enumerate(recent):
            came = timezone.make_aware(datetime.combine(m.joined_on, time(10))) - timedelta(days=rng.randint(3, 9))
            lead = Lead.objects.create(gym=gym, branch=m.home_branch, first_name=m.user.first_name, last_name=m.user.last_name, phone=m.user.phone,
                                       source=["instagram", "referral", "walk_in", "web", "tiktok", "instagram", "whatsapp"][j], status="won",
                                       member=m, won_at=timezone.make_aware(datetime.combine(m.joined_on, time(11))), assigned_to=staff[j % 3])
            Lead.objects.filter(pk=lead.pk).update(created_at=came)
            a = LeadActivity.objects.create(lead=lead, kind="status", text="Se inscribió como socio", created_by=staff[j % 3].user)
            LeadActivity.objects.filter(pk=a.pk).update(created_at=lead.won_at)

        # una clase llena con lista de espera (Valeria está en la fila)
        upcoming = sorted((c for c in klasses if c.branch_id == carolina.id and c.weekday != today.weekday()),
                          key=lambda c: (c.weekday - today.weekday()) % 7)
        c = upcoming[0]
        day = today + timedelta(days=(c.weekday - today.weekday()) % 7)
        ClassBooking.objects.filter(gym_class=c, member=star, date=day).delete()
        taken = set(ClassBooking.objects.filter(gym_class=c, date=day).exclude(status="cancelled").values_list("member_id", flat=True))
        pool = [m for m in members if m.id not in taken and m != star]
        rng.shuffle(pool)
        while len(taken) < c.capacity and pool:
            m = pool.pop()
            ClassBooking.objects.update_or_create(gym=gym, gym_class=c, member=m, date=day, defaults={"status": "booked"})
            taken.add(m.id)
        for k, m in enumerate([pool.pop(), star, pool.pop()]):
            w = WaitlistEntry.objects.create(gym=gym, gym_class=c, member=m, date=day)
            WaitlistEntry.objects.filter(pk=w.pk).update(created_at=timezone.now() - timedelta(hours=10 - k * 3))

        # algunos socios con plan vigente dejaron de venir: son los que aparecen en riesgo
        for m in members[28:36]:
            away = rng.randint(15, 32)
            CheckIn.objects.filter(member=m, checked_in_at__gte=timezone.now() - timedelta(days=away)).delete()

        # avisos de retención que ya se mandaron
        from apps.crm.retention import TEMPLATES

        for m in members[30:33]:
            MemberNudge.objects.create(gym=gym, member=m, kind="miss_you", created_by=owner.user,
                                       message=TEMPLATES["miss_you"][1].format(name=m.user.first_name, days=16, gym=gym.name))
            MemberNudge.objects.filter(member=m).update(created_at=timezone.now() - timedelta(days=3))

    def _medals(self, gym, members, star, rng):
        """Medallas con fechas creíbles. La más reciente de Valeria es de anteayer, para que se vea como nueva."""
        from apps.gamification.catalog import sync
        from apps.gamification.models import MemberAchievement

        now = timezone.now()
        # Valeria marca su entrada cada vez que entrena
        seen = {timezone.localtime(c).date() for c in star.checkins.values_list("checked_in_at", flat=True)}
        for w in star.workout_sessions.filter(finished_at__isnull=False).order_by("date"):
            if w.date not in seen and (w.started_at or now) <= now:
                at = (w.started_at or timezone.make_aware(datetime.combine(w.date, time(18, 30)))) - timedelta(minutes=6)
                CheckIn.objects.create(gym=gym, member=star, checked_in_at=at, branch=star.home_branch, source="qr")
                seen.add(w.date)
        for m in members:
            sync(m, notify=False)
            start = timezone.make_aware(datetime.combine(m.joined_on, time(18)))
            span = max((now - start).days - 2, 1)
            got = list(MemberAchievement.objects.filter(member=m).order_by("id"))  # en el orden del catálogo
            days = sorted(rng.randint(1, span) for _ in got)
            for a, d in zip(got, days):
                MemberAchievement.objects.filter(pk=a.pk).update(unlocked_at=start + timedelta(days=d, hours=rng.randint(0, 3)))
        last = MemberAchievement.objects.filter(member=star).order_by("-unlocked_at").first()
        if last:
            MemberAchievement.objects.filter(pk=last.pk).update(unlocked_at=now - timedelta(days=2))
        for m in members[40:43]:
            GymMember.objects.filter(pk=m.pk).update(show_in_ranking=False)

    # --- ayudantes -------------------------------------------------------------------------------
    def _user(self, email, first, last, phone=""):
        user = User.objects.filter(email=email).first()
        if user:
            return user
        return User.objects.create_user(email=email, password=PASSWORD, first_name=first, last_name=last, phone=phone)

    def _routine(self, gym, coach, data, shift=0):
        routine = Routine.objects.create(gym=gym, name=data["name"], description=data["description"], level=data["level"],
                                         goal=data["goal"], weeks=data["weeks"], created_by=coach)
        for order, (name, weekday, items) in enumerate(data["days"]):
            day = RoutineDay.objects.create(routine=routine, name=name, weekday=(weekday + shift) % 7, order=order)
            for i, (ex_name, sets, rmin, rmax, rest) in enumerate(items):
                ex = Exercise.objects.get(gym__isnull=True, name=ex_name)
                RoutineExercise.objects.create(day=day, exercise=ex, order=i, sets=sets, reps_min=rmin, reps_max=rmax, rest_seconds=rest)
        return routine

    def _sell(self, gym, member, plan, start, by, rng, paid=True, status="active"):
        sub = Subscription.objects.create(gym=gym, member=member, plan=plan, start_date=start,
                                          end_date=start + timedelta(days=plan.duration_days - 1), price=plan.price,
                                          visits_limit=plan.visits_limit, status=status, created_by=by)
        if paid:
            Payment.objects.create(gym=gym, member=member, subscription=sub, amount=plan.price, paid_on=start, branch=member.home_branch,
                                   method=rng.choice(["cash", "transfer", "transfer", "card"]), recorded_by=by)
        elif rng.random() < 0.5:
            Payment.objects.create(gym=gym, member=member, subscription=sub, amount=(plan.price / 2).quantize(Decimal("0.01")),
                                   paid_on=start, method="cash", recorded_by=by, branch=member.home_branch)
        return sub

    def _nutrition(self, gym, member, coach, goal, calories):
        protein = int(calories * (0.3 if goal != "gain" else 0.25) / 4)
        fat = int(calories * 0.27 / 9)
        carbs = int((calories - protein * 4 - fat * 9) / 4)
        plan = NutritionPlan.objects.create(
            gym=gym, member=member, created_by=coach, name={"lose": "Definición", "maintain": "Mantenimiento", "gain": "Volumen limpio"}[goal],
            goal=goal, calories=calories, protein_g=protein, carbs_g=carbs, fat_g=fat, water_l=Decimal("2.5"),
            start_date=timezone.localdate() - timedelta(days=21),
            notes="Toma un vaso de agua antes de cada comida.\nPrioriza la proteína en cada plato.\nLos fines de semana puedes cambiar una comida por la que quieras.",
        )
        meals = [
            ("Desayuno", "07:00", "2 huevos revueltos\n1 taza de avena con frutillas\nCafé sin azúcar", 0.25),
            ("Media mañana", "10:30", "Yogur griego\nUn puñado de almendras", 0.1),
            ("Almuerzo", "13:30", "Pechuga de pollo a la plancha (150 g)\nArroz integral (1 taza)\nEnsalada con aguacate", 0.3),
            ("Antes de entrenar", "17:00", "Guineo\nTostada con mantequilla de maní", 0.1),
            ("Cena", "20:00", "Tilapia o atún (150 g)\nVegetales al vapor\nPapa cocida mediana", 0.25),
        ]
        for i, (name, at, foods, share) in enumerate(meals):
            Meal.objects.create(plan=plan, order=i, name=name, time=time.fromisoformat(at), foods=foods,
                                calories=int(calories * share), protein_g=int(protein * share), carbs_g=int(carbs * share), fat_g=int(fat * share))

    PRODUCTS = [
        # nombre, categoría, marca, precio sin IVA, costo, IVA, color, stock Carolina, stock Cumbayá, solo VIP
        ("Proteína whey 2 lb vainilla", "supplements", "Optimum", "38.00", "24.00", "15", "#F97316", 14, 6, False),
        ("Proteína whey 2 lb chocolate", "supplements", "Optimum", "38.00", "24.00", "15", "#A16207", 9, 4, False),
        ("Creatina monohidratada 300 g", "supplements", "MuscleTech", "26.00", "15.50", "15", "#3B82F6", 11, 2, False),
        ("Pre entreno C4 30 servicios", "supplements", "Cellucor", "32.00", "20.00", "15", "#EF4444", 3, 5, False),
        ("BCAA 2:1:1 polvo", "supplements", "Scivation", "29.00", "17.00", "15", "#22C55E", 7, 3, False),
        ("Agua sin gas 600 ml", "drinks", "Tesalia", "0.70", "0.30", "0", "#06B6D4", 60, 35, False),
        ("Bebida isotónica 500 ml", "drinks", "Gatorade", "1.30", "0.75", "15", "#14B8A6", 34, 20, False),
        ("Batido de proteína listo 330 ml", "drinks", "Fuerza Urbana", "3.50", "1.60", "15", "#EC4899", 18, 4, False),
        ("Barra de proteína 60 g", "snacks", "Quest", "2.80", "1.40", "15", "#EAB308", 40, 22, False),
        ("Mix de frutos secos 100 g", "snacks", "Nature's Heart", "2.20", "1.10", "0", "#84CC16", 25, 2, False),
        ("Camiseta Fuerza Urbana", "apparel", "Fuerza Urbana", "17.39", "8.00", "15", "#E11D48", 12, 8, False),
        ("Buzo con capucha Black", "apparel", "Fuerza Urbana", "34.78", "16.00", "15", "#FBBF24", 4, 2, True),
        ("Guantes de entrenamiento", "accessories", "Harbinger", "15.00", "7.50", "15", "#8B5CF6", 10, 5, False),
        ("Shaker 700 ml", "accessories", "BlenderBottle", "8.00", "3.20", "15", "#F43F5E", 22, 12, False),
        ("Bandas de resistencia x5", "accessories", "Fuerza Urbana", "18.00", "7.00", "15", "#10B981", 6, 3, False),
        ("Toalla de microfibra", "accessories", "Fuerza Urbana", "9.00", "3.50", "15", "#64748B", 15, 9, False),
        ("Evaluación con nutricionista", "services", "Fuerza Urbana", "20.00", "0", "15", "#FBBF24", None, None, False),
    ]

    def _store(self, gym, members, star, reception, reception2, carolina, cumbaya, today, rng):
        products = []
        for name, cat, brand, price, cost, tax, color, s1, s2, vip in self.PRODUCTS:
            p = Product.objects.create(gym=gym, name=name, category=cat, brand=brand, price=Decimal(price), cost=Decimal(cost),
                                       tax_rate=Decimal(tax), color=color, track_stock=s1 is not None, vip_only=vip,
                                       min_stock=5 if cat != "drinks" else 12, sku=f"FU-{len(products) + 1:03d}")
            if s1 is not None:
                move_stock(p, carolina, s1 + 14, "purchase", reason="Compra inicial a proveedor", unit_cost=p.cost)
                move_stock(p, cumbaya, s2 + 7, "purchase", reason="Compra inicial a proveedor", unit_cost=p.cost)
            products.append(p)
        cfg, _ = InvoiceSettings.objects.get_or_create(gym=gym)
        cfg.enabled, cfg.ruc, cfg.legal_name, cfg.trade_name = True, "3091847212001", "FUERZA URBANA DEMO S.A.S.", "Fuerza Urbana"
        cfg.head_office_address, cfg.rimpe = "Av. República de El Salvador N34-12, Quito", "emprendedor"
        cfg.save()
        sellable = [p for p in products if p.is_active and not p.vip_only]
        weights = [3, 2, 2, 1, 1, 8, 6, 4, 7, 3, 1, 0, 1, 3, 1, 2, 1]
        for d in range(30, -1, -1):
            day = today - timedelta(days=d)
            for _ in range(rng.randint(2, 7)):
                branch = carolina if rng.random() < 0.65 else cumbaya
                picks = rng.choices(sellable, weights=weights[:len(sellable)], k=rng.randint(1, 3))
                items = {}
                for p in picks:
                    items[p] = items.get(p, 0) + (1 if p.category not in ("drinks", "snacks") else rng.randint(1, 3))
                buyer = rng.choice(members + [None, None, None])
                ok = all(not p.track_stock or p.stock_in(branch) >= q for p, q in items.items())
                if not ok:
                    continue
                at = timezone.make_aware(datetime.combine(day, time(rng.choice([7, 8, 12, 17, 18, 19, 20]), rng.randint(0, 59))))
                if at > timezone.now():
                    continue
                order = create_order(gym=gym, branch=branch, items=list(items.items()), member=buyer,
                                     by=(reception if branch == carolina else reception2).user, method=rng.choice(["cash", "cash", "transfer", "card"]))
                Order.objects.filter(pk=order.pk).update(created_at=at, paid_at=at)
                order.movements.update(created_at=at)
                if order.total <= 50 and rng.random() < 0.25:
                    invoice_order(order, {"customer_id_type": "07"})
                elif buyer and rng.random() < 0.2:
                    invoice_order(order, {"customer_id_type": "05", "customer_id": buyer.id_number, "customer_name": buyer.user.get_full_name(),
                                          "customer_email": buyer.user.email})
        # pedidos de la app esperando en recepción, uno de la socia demo con su descuento VIP
        whey, shaker, bar = products[0], products[13], products[8]
        for p in (whey, shaker, bar, products[6]):
            for br in (carolina, cumbaya):
                if p.stock_in(br) < 8:
                    move_stock(p, br, 12, "purchase", reason="Reposición del proveedor", unit_cost=p.cost)
        create_order(gym=gym, branch=carolina, items=[(whey, 1), (shaker, 1)], member=star, channel="app")
        for m in members[3:5]:
            create_order(gym=gym, branch=m.home_branch or carolina, items=[(bar, 2), (products[6], 2)], member=m, channel="app")
        from apps.invoicing.models import Invoice
        from apps.invoicing.services import simulate_authorization

        for inv in Invoice.objects.filter(gym=gym):
            simulate_authorization(inv)
        for pay in star.payments.order_by("-paid_on")[:2]:
            simulate_authorization(invoice_payment(pay, {"customer_id_type": "05", "customer_id": star.id_number,
                                                         "customer_name": "Valeria Montalvo", "customer_email": "socio@demo.com"}))

    def _staff(self, gym, reception, reception2, coach1, coach2, carolina, cumbaya, today, rng):
        people = [
            (reception, "Karla", "Ruiz", "reception", carolina, "#F97316", [(d, "06:00", "14:00") for d in range(5)] + [(5, "08:00", "14:00"), (6, "08:00", "14:00")]),
            (reception2, "Pedro", "Lasso", "reception", cumbaya, "#22C55E", [(d, "13:00", "21:00") for d in range(5)]),
            (coach1, "Diego", "Benítez", "trainer", carolina, "#3B82F6", [(d, "06:00", "12:00") for d in (0, 2, 4)] + [(d, "16:00", "21:00") for d in (1, 3)]),
            (coach2, "María", "Castillo", "trainer", cumbaya, "#A855F7", [(d, "07:00", "13:00") for d in range(5)]),
            (None, "Rosa", "Quishpe", "cleaning", carolina, "#EAB308", [(d, "05:30", "11:30") for d in range(6)] + [(6, "07:30", "14:30")]),
            (None, "Luis", "Chicaiza", "maintenance", None, "#14B8A6", [(d, "09:00", "13:00") for d in (1, 3, 5)]),
        ]
        salaries = {"reception": ("520", None), "trainer": ("700", "6.50"), "cleaning": ("470", None), "maintenance": (None, "5.00")}
        for member, first, last, pos, branch, color, shifts in people:
            sal, rate = salaries[pos]
            emp = Employee.objects.create(
                gym=gym, member=member, branch=branch, first_name=first, last_name=last, position=pos, color=color,
                contract="hourly" if pos == "maintenance" else "full", hire_date=today - timedelta(days=rng.randint(90, 600)),
                salary=Decimal(sal) if sal else None, hourly_rate=Decimal(rate) if rate else None,
                phone=f"09{rng.randint(10000000, 99999999)}", email=member.user.email if member else "",
            )
            for wd, start, end in shifts:
                Shift.objects.create(gym=gym, employee=emp, branch=branch, weekday=wd, start_time=time.fromisoformat(start), end_time=time.fromisoformat(end))
            emp_shifts = list(emp.shifts.all())
            for d in range(21, -1, -1):
                day = today - timedelta(days=d)
                for s in [x for x in emp_shifts if x.weekday == day.weekday()]:
                    if d > 0 and rng.random() < 0.06:
                        continue  # falta
                    delay = rng.choice([-8, -5, -3, -2, 0, 0, 1, 3, 4, 7, 12, 18]) if rng.random() < 0.85 else rng.randint(20, 35)
                    cin = timezone.make_aware(datetime.combine(day, s.start_time)) + timedelta(minutes=delay)
                    cout = timezone.make_aware(datetime.combine(day, s.end_time)) + timedelta(minutes=rng.randint(-5, 15))
                    now = timezone.now()
                    if cin > now:
                        continue
                    TimeEntry.objects.create(gym=gym, employee=emp, branch=s.branch or carolina, clock_in=cin,
                                             clock_out=cout if cout < now else None, source="self" if member else "desk",
                                             late_minutes=late_minutes(emp, cin))

    def _community(self, gym, owner, coach, members, star, carolina, cumbaya, today, rng):
        now = timezone.now()
        sponsors = [
            Sponsor.objects.create(gym=gym, name="NutriAndes", category="Nutrición deportiva", tier="gold", color="#22C55E", order=1,
                                   description="Suplementos y asesoría nutricional en Quito.", benefit="15 % de descuento en suplementos mostrando tu pase",
                                   promo_code="FUERZA15", website="https://nutriandes.example", phone="02 245 7788", address="Av. Eloy Alfaro N32-10"),
            Sponsor.objects.create(gym=gym, name="Kinesis Fisioterapia", category="Fisioterapia", tier="gold", color="#3B82F6", order=2,
                                   description="Rehabilitación de lesiones deportivas y masajes de descarga.", benefit="Primera evaluación gratis para socios",
                                   phone="02 333 1020", address="Cumbayá, Plaza Modena"),
            Sponsor.objects.create(gym=gym, name="Café Andino", category="Cafetería", tier="silver", color="#A16207", order=3,
                                   description="Café de especialidad y batidos de proteína.", benefit="Batido de proteína a $3 los fines de semana"),
            Sponsor.objects.create(gym=gym, name="Runners Ecuador", category="Ropa y calzado", tier="bronze", color="#EF4444", order=4,
                                   description="Zapatillas y ropa técnica para entrenar.", benefit="10 % en calzado de entrenamiento", promo_code="RUNFU10"),
        ]
        posts = [
            dict(kind="news", title="Horario especial de fin de año", pinned=True, color="#F97316", ago=2,
                 body="El 31 de diciembre abrimos de 6:00 a 13:00 y el 1 de enero estaremos cerrados. Del 2 de enero en adelante volvemos al horario normal en las dos sedes."),
            dict(kind="event", title="Reto de dominadas de enero", color="#A855F7", ago=3, starts=now + timedelta(days=9, hours=2), location="Zona de barras, La Carolina", capacity=30,
                 body="¿Cuántas dominadas seguidas haces? Inscríbete, entrena con tu coach y compite por un mes gratis. Habrá categorías principiante y avanzado."),
            dict(kind="promo", title="Enero sin excusas: 20 % en el plan trimestral", color="#22C55E", ago=1, valid=today + timedelta(days=12), code="ENERO20",
                 body="Renueva o empieza tu plan trimestral antes del 10 de enero y llévate un 20 % de descuento. Pídelo en recepción con el código."),
            dict(kind="promo", title="15 % en suplementos con NutriAndes", color="#14B8A6", ago=5, valid=today + timedelta(days=40), code="FUERZA15", sponsor=sponsors[0],
                 body="Nuestro auspiciante te da 15 % de descuento en toda su tienda mostrando tu pase de Fuerza Urbana."),
            dict(kind="event", title="Clase abierta de movilidad en Cumbayá", color="#3B82F6", ago=6, starts=now + timedelta(days=4, hours=-3), location="Sala 1, Cumbayá", capacity=20, branch=cumbaya,
                 body="Trae a un amigo a una clase de movilidad guiada por María. Ideal si pasas muchas horas sentado."),
            dict(kind="news", title="Nuevas barras paralelas en La Carolina", color="#EAB308", ago=9, branch=carolina,
                 body="Ya instalamos dos juegos de paralelas nuevos y una barra a distinta altura para muscle up. ¡Vengan a estrenarlas!"),
            dict(kind="promo", title="Socios VIP: toalla de microfibra de regalo", color="#FBBF24", ago=4, valid=today + timedelta(days=20), vip=True,
                 body="Pasa por recepción y reclama tu toalla de microfibra de regalo por ser parte del club VIP."),
        ]
        regular = [m for m in members if m.role == "member"]
        for d in posts:
            post = Post.objects.create(gym=gym, kind=d["kind"], title=d["title"], body=d["body"], color=d["color"], pinned=d.get("pinned", False),
                                       vip_only=d.get("vip", False), promo_code=d.get("code", ""), valid_until=d.get("valid"), starts_at=d.get("starts"),
                                       location=d.get("location", ""), capacity=d.get("capacity"), branch=d.get("branch"), sponsor=d.get("sponsor"),
                                       notified=True, created_by=owner if d["kind"] != "event" else coach)
            Post.objects.filter(pk=post.pk).update(created_at=now - timedelta(days=d["ago"], hours=rng.randint(0, 6)))
            for m in rng.sample(regular, rng.randint(6, 18)):
                PostLike.objects.get_or_create(post=post, member=m)
            if post.kind == "event":
                for m in rng.sample(regular, rng.randint(5, 12)):
                    EventRsvp.objects.get_or_create(post=post, member=m)
            prefix = {"news": "Novedad", "promo": "Promoción", "event": "Evento"}[post.kind]
            audience = [m for m in regular if not post.branch_id or m.home_branch_id == post.branch_id]
            if post.vip_only:
                audience = [m for m in audience if m.subscriptions.filter(plan__is_vip=True, end_date__gte=today).exists()]
            created = timezone.now() - timedelta(days=d["ago"])
            Notification.objects.bulk_create([Notification(gym=gym, recipient=m, kind=post.kind, title=f"{prefix}: {post.title}", body=post.body[:280],
                                                           link="/novedades", emailed=True, read_at=created if d["ago"] > 2 else None) for m in audience])
        Notification.objects.create(gym=gym, recipient=star, kind="training", title="Tienes un plan de nutrición nuevo", link="/nutricion",
                                    body="Definición: 1750 kcal al día, armado por Diego Benítez.", read_at=now - timedelta(days=20))
        # calificaciones de quienes asistieron o compraron
        comments = {5: ["Excelente clase, salí muerta pero feliz.", "El coach corrige la técnica todo el tiempo.", "La mejor del horario."],
                    4: ["Muy buena, aunque la sala se llena.", "Me gustó, faltó un poco más de calentamiento."], 3: ["Bien, pero empezó tarde."], 2: ["Demasiada gente ese día."]}
        seen = set()
        for b in Booking.objects.filter(gym=gym, status="attended").select_related("gym_class__trainer", "member")[:120]:
            if b.member_id == star.id or (b.member_id, b.gym_class_id) in seen or rng.random() < 0.35:
                continue
            seen.add((b.member_id, b.gym_class_id))
            stars = rng.choices([5, 4, 3, 2], [50, 32, 12, 6])[0]
            Rating.objects.create(gym=gym, member=b.member, target="class", gym_class=b.gym_class, stars=stars,
                                  comment=rng.choice(comments[stars]) if rng.random() < 0.4 else "")
            if b.gym_class.trainer_id and not Rating.objects.filter(member=b.member, trainer=b.gym_class.trainer).exists() and rng.random() < 0.5:
                Rating.objects.create(gym=gym, member=b.member, target="trainer", trainer=b.gym_class.trainer, stars=rng.choices([5, 4, 3], [65, 28, 7])[0],
                                      comment=rng.choice(["Súper paciente y motivador.", "Explica muy bien.", ""]))
        prod_comments = ["Buen sabor, se disuelve fácil.", "Me duró más de lo que pensaba.", "Precio justo.", "Un poco dulce para mi gusto."]
        bought = set()
        for item in OrderItem.objects.filter(order__gym=gym, order__status="paid", order__member__isnull=False).select_related("order__member", "product")[:200]:
            key = (item.order.member_id, item.product_id)
            if key in bought or item.order.member_id == star.id or rng.random() < 0.6:
                continue
            bought.add(key)
            Rating.objects.create(gym=gym, member=item.order.member, target="product", product=item.product, stars=rng.choices([5, 4, 3, 2], [45, 35, 14, 6])[0],
                                  comment=rng.choice(prod_comments) if rng.random() < 0.35 else "")
        run_reminders(gym)

    def _audit(self, gym, owner, reception, reception2, members, carolina, cumbaya, rng):
        now = timezone.now()
        rows = [
            (owner, None, "settings.update", "Cambió los ajustes del gimnasio", {"opening_hours": ["Lun a Vie 6:00 a 21:00", "Lun a Vie 6:00 a 22:00"]}, 2900),
            (owner, cumbaya, "branch.create", "Creó la sede Cumbayá", {}, 2800),
            (owner, None, "plan.create", "Creó el plan VIP Black a 95.00", {}, 2700),
            (owner, None, "permissions.update", "Cambió los permisos de los roles", {"trainer": {"agregados": ["news.manage"], "quitados": []}}, 2000),
        ]
        for m in members[1:12]:
            br = m.home_branch
            who = reception if br == carolina else reception2
            rows.append((who.user if hasattr(who, "user") else who, br, "subscription.create", f"Vendió Mensual a {m.user.get_full_name()} por 30.00", {}, rng.randint(30, 1800)))
            rows.append((who.user if hasattr(who, "user") else who, br, "payment.create", f"Registró un pago de 30.00 de {m.user.get_full_name()}", {}, rng.randint(30, 1800)))
        for m in members[20:23]:
            rows.append((owner, m.home_branch, "checkin.force", f"Dejó pasar a {m.user.get_full_name()} sin membresía vigente (No tiene una membresía vigente.)", {}, rng.randint(60, 600)))
        rows.append((reception.user, carolina, "member.update", f"Editó la ficha de {members[0].user.get_full_name()}", {"phone": ["0995550000", "0995556677"]}, 300))
        for actor, br, action, summary, changes, minutes in rows:
            log = AuditLog.objects.create(gym=gym, branch=br, actor=actor, action=action, summary=summary, changes=changes)
            AuditLog.objects.filter(pk=log.pk).update(created_at=now - timedelta(minutes=minutes))

    def _history(self, gym, member, plans, joined, today, by, rng, home=None, vip=None, local=None):
        weights = [("Mensual", 6), ("Trimestral", 3), ("Anual", 1), ("Pack 12 clases", 1)]
        name = rng.choices([w[0] for w in weights], [w[1] for w in weights])[0]
        plan = plans[name]
        if vip is not None:
            plan = vip
        elif local is not None and home is not None and home.name == "Cumbayá" and rng.random() < 0.35:
            plan = local
        cursor = joined
        profile = rng.random()  # define si termina al día, por vencer o vencido
        while True:
            sub = self._sell(gym, member, plan, cursor, by, rng, paid=rng.random() > 0.08)
            nxt = sub.end_date + timedelta(days=1)
            if nxt > today:
                break
            if profile < 0.18 and nxt > today - timedelta(days=40):
                break  # deja vencer la membresía
            cursor = nxt
        if profile > 0.95:
            sub.status = "frozen"
            sub.frozen_on = today - timedelta(days=5)
            sub.save()

    def _train(self, member, routine, today, rng, weeks, base_weight):
        days = list(routine.days.all())
        start = today - timedelta(weeks=weeks)
        progress = 0
        for d in range((today - start).days, 0, -1):
            date = today - timedelta(days=d)
            planned = [x for x in days if x.weekday == date.weekday()]
            if not planned or rng.random() < 0.15:
                continue
            day = planned[0]
            session = start_session(member, day, today=date)
            session.date = date
            started = timezone.make_aware(datetime.combine(date, time(rng.choice([7, 18, 19]), rng.randint(0, 50))))
            session.started_at = started
            session.duration_minutes = rng.randint(45, 75)
            session.finished_at = started + timedelta(minutes=session.duration_minutes)
            session.feeling = rng.choice(["great", "good", "good", "ok", "tired"])
            session.save()
            progress += 1
            for s in session.sets.select_related("exercise"):
                ex = s.exercise
                if ex.equipment in ("barbell", "dumbbell", "kettlebell"):
                    base = {"Press de banca": 40, "Sentadilla con barra": 50, "Peso muerto rumano": 16, "Hip thrust": 50,
                            "Press militar con mancuernas": 10, "Remo con mancuerna": 14, "Curl de bíceps": 8, "Swing con pesa rusa": 16}.get(ex.name, 10)
                    s.weight = Decimal(str(round((base * base_weight + progress * 0.6) / 2.5) * 2.5))
                elif ex.name in ("Dominadas", "Fondos en paralelas") and progress > 18:
                    s.weight = Decimal("5.0")
                else:
                    s.weight = Decimal("0")
                top = int(s.target_reps.split("-")[-1]) if s.target_reps else 10
                low = int(s.target_reps.split("-")[0]) if s.target_reps else 8
                s.reps = max(1, min(top, low + progress // 6 + rng.randint(-1, 1)))
                s.done = True
                s.save()
        WorkoutSession.objects.filter(member=member, date=today, finished_at__isnull=True).delete()

    def _weights(self, gym, member, today, rng, start, end, days):
        end = end if end is not None else start + rng.uniform(-4, 2)
        points = max(4, days // 7)
        for i in range(points + 1):
            date = today - timedelta(days=days - int(i * days / points))
            value = start + (end - start) * (i / points) + rng.uniform(-0.4, 0.4)
            BodyMeasurement.objects.create(
                gym=gym, member=member, date=date, weight_kg=Decimal(str(round(value, 1))),
                body_fat_pct=Decimal(str(round(24 - 4 * (i / points) + rng.uniform(-0.5, 0.5), 1))) if i % 4 == 0 else None,
                waist_cm=Decimal(str(round(78 - 5 * (i / points), 1))) if i % 4 == 0 else None,
            )
