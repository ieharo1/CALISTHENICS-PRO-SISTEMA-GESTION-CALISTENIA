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
from apps.nutrition.models import Meal, NutritionPlan
from apps.gyms.services import create_gym_with_owner
from apps.memberships.models import Payment, Plan, Subscription
from apps.progress.models import BodyMeasurement
from apps.routines.models import Exercise, Routine, RoutineAssignment, RoutineDay, RoutineExercise
from apps.workouts.models import WorkoutSession, WorkoutSet
from apps.workouts.services import start_session

User = get_user_model()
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
        branches = [carolina, cumbaya]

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
        )
        self._sell(gym, star, plans["Trimestral"], today - timedelta(days=150), owner, rng, paid=True)
        self._sell(gym, star, plans["Trimestral"], today - timedelta(days=60), owner, rng, paid=True)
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
                trainer=rng.choice(coaches + [None]), joined_on=joined, gender=gender, home_branch=home,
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

        # Rutinas asignadas y entrenamientos
        RoutineAssignment.objects.create(gym=gym, routine=routines[1], member=star, assigned_by=coach1.user, start_date=today - timedelta(days=84),
                                         notes="Valeria, sube 2,5 kg cuando completes todas las series con buena técnica. ¡Vamos por esas 10 dominadas!")
        self._train(star, routines[1], today, rng, weeks=12, base_weight=1.0)
        self._weights(gym, star, today, rng, start=68.4, end=64.1, days=150)
        self._nutrition(gym, star, coach1, "lose", 1750)
        for m in members[1:9]:
            self._nutrition(gym, m, rng.choice(coaches), rng.choice(["lose", "maintain", "gain"]), rng.choice([1900, 2200, 2500, 2800]))
        self._audit(gym, owner, admin, reception2, members, carolina, cumbaya, rng)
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
