<p align="center">
  <img src="docs/assets/banner.svg" alt="Calisthenics Pro" width="100%">
</p>

<p align="center"><b>Tu sistema de calistenia: arma rutinas, registra cada entreno y mira cómo subes de nivel.</b></p>

<p align="center">
Crea rutinas con tus ejercicios, registra series, repeticiones y cómo te sentiste en cada sesión, y sigue tu progreso con gráficas por ejercicio. Una API Django REST con login JWT, un frontend React rápido y todo empaquetado para levantarse con <code>docker-compose up</code> en tu propio servidor.
</p>

<p align="center">
  <img alt="Licencia" src="https://img.shields.io/badge/licencia-todos%20los%20derechos%20reservados-lightgrey">
  <img alt="Self-hosted" src="https://img.shields.io/badge/self--hosted-%F0%9F%8F%A0-2ea44f">
  <img alt="Django" src="https://img.shields.io/badge/Django-4.2-092E20?logo=django&logoColor=white">
  <img alt="DRF" src="https://img.shields.io/badge/DRF-3.14-A30000?logo=django&logoColor=white">
  <img alt="JWT" src="https://img.shields.io/badge/auth-JWT-000000?logo=jsonwebtokens&logoColor=white">
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-15-4169E1?logo=postgresql&logoColor=white">
  <br>
  <img alt="React" src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black">
  <img alt="Vite" src="https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white">
  <img alt="TailwindCSS" src="https://img.shields.io/badge/Tailwind-3-06B6D4?logo=tailwindcss&logoColor=white">
  <img alt="Docker" src="https://img.shields.io/badge/Docker-compose-2496ED?logo=docker&logoColor=white">
  <img alt="Último commit" src="https://img.shields.io/github/last-commit/ieharo1/CALISTHENICS-PRO-SISTEMA-GESTION-CALISTENIA?label=último%20commit">
</p>

<!-- CAPTURAS -->

---

## 💡 ¿Por qué?

La mayoría de apps de entrenamiento te encierran en su servidor, te piden suscripción o desaparecen cuando cierra la empresa. **Calisthenics Pro corre donde tú quieras**: tus rutinas, tus entrenos y tu progreso viven en tu propia base PostgreSQL. Está pensado para la calistenia, donde lo que cuenta son las repeticiones, las series y avanzar de flexiones a muscle-ups, no solo el peso.

## ✨ Funciones

| | |
|---|---|
| 🏠 **Dashboard** | Entrenamientos, minutos, promedio por sesión y calorías del último mes, tus rutinas y tus últimas sesiones de un vistazo. |
| 📋 **Rutinas** | Crea rutinas a tu medida, agrega ejercicios con series y repeticiones, y márcalas como públicas para compartirlas. |
| 🤸 **Ejercicios** | Catálogo con 20 ejercicios de calistenia precargados, por grupo muscular y dificultad, con búsqueda y filtros. |
| 🏋️ **Entrenamientos** | Registra cada sesión: rutina, duración, calorías, series y reps por ejercicio, notas y cómo te sentiste (😄 a 😩). |
| 📈 **Progreso** | Guarda reps, series y peso por ejercicio y míralo en gráficas con Recharts para ver tu evolución. |
| 👤 **Perfil** | Edita tus datos y cambia tu contraseña. |
| 🔐 **Cuentas seguras** | Registro e inicio de sesión con JWT, renovación automática del token y datos separados por usuario. |
| 🐳 **Docker Compose** | PostgreSQL, API y frontend se levantan juntos con un `docker-compose up`. |

## 🚀 Inicio rápido

```bash
git clone https://github.com/ieharo1/CALISTHENICS-PRO-SISTEMA-GESTION-CALISTENIA.git
cd CALISTHENICS-PRO-SISTEMA-GESTION-CALISTENIA
cp .env.example .env            # edita tus valores
docker-compose up --build -d

# Carga los 20 ejercicios de ejemplo
docker-compose exec backend python manage.py loaddata apps/routines/fixtures/exercises.json

# (Opcional) usuario administrador
docker-compose exec backend python manage.py createsuperuser
```

Luego abre:

- **App:** http://localhost
- **API:** http://localhost:8000/api/v1/
- **Admin de Django:** http://localhost:8000/admin/

## 🧱 Stack

| Capa | Tecnología |
|---|---|
| **Backend** | Django 4.2, Django REST Framework, SimpleJWT, django-filter, django-cors-headers, Gunicorn, WhiteNoise |
| **Base de datos** | PostgreSQL 15 |
| **Frontend** | React 18, Vite 5, TailwindCSS 3, Zustand, React Router 6, Recharts, Axios, lucide-react, react-hot-toast |
| **DevOps** | Docker, Docker Compose, Nginx |

## 🏗️ Arquitectura

```
┌─────────────────────────────────────────────────────────┐
│                      Nginx (8080)                       │
├─────────────────────────────────────────────────────────┤
│  Frontend (80)          │        Backend (8000)         │
│  ┌──────────────────┐   │   ┌────────────────────────┐ │
│  │  React + Vite    │   │   │  Django REST API       │ │
│  │  TailwindCSS     │   │   │  SimpleJWT             │ │
│  │  Zustand         │   │   │  PostgreSQL            │ │
│  └──────────────────┘   │   └────────────────────────┘ │
└─────────────────────────────────────────────────────────┘
```

<details>
<summary><b>📁 Estructura del proyecto</b></summary>

```
CALISTHENICS-PRO-SISTEMA-GESTION-CALISTENIA/
├── backend/                    # API Django
│   ├── apps/
│   │   ├── users/              # Usuarios y autenticación
│   │   ├── routines/           # Rutinas y ejercicios
│   │   ├── workouts/           # Registros de entrenamiento
│   │   └── progress/           # Seguimiento de progreso
│   ├── config/                 # Configuración Django
│   ├── manage.py
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/                   # Aplicación React
│   ├── src/
│   │   ├── api/                # Servicios API (axios)
│   │   ├── components/         # Componentes reutilizables
│   │   ├── pages/              # Páginas de la aplicación
│   │   ├── store/              # Estado global (Zustand)
│   │   └── routes/             # Rutas protegidas
│   ├── package.json
│   ├── vite.config.js
│   └── Dockerfile
├── docs/assets/                # Banner y capturas del README
├── nginx/                      # Proxy inverso opcional (puerto 8080)
├── docker-compose.yml
└── .env.example
```

</details>

<details>
<summary><b>🔧 Desarrollo local (sin Docker)</b></summary>

**Backend**

```bash
cd backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
# Crea la base PostgreSQL y configura .env
python manage.py migrate
python manage.py loaddata apps/routines/fixtures/exercises.json
python manage.py createsuperuser
python manage.py runserver
```

**Frontend**

```bash
cd frontend
npm install
npm run dev
```

</details>

---

## 🔐 Autenticación

El sistema usa JWT (JSON Web Tokens) para autenticación:

1. **Login:** `POST /api/v1/auth/login/`
   ```json
   {
     "username": "usuario",
     "password": "contraseña"
   }
   ```

2. **Registro:** `POST /api/v1/auth/register/`
   ```json
   {
     "username": "nuevo_usuario",
     "email": "email@ejemplo.com",
     "first_name": "Juan",
     "last_name": "Pérez",
     "password": "contraseña_segura",
     "password2": "contraseña_segura"
   }
   ```

3. **Refresh Token:** `POST /api/v1/auth/token/refresh/`

---

## 📡 Endpoints de la API

### Autenticación (`/api/v1/auth/`)
| Método | Endpoint | Descripción |
|--------|----------|-------------|
| POST | `/login/` | Iniciar sesión |
| POST | `/register/` | Registrar usuario |
| POST | `/logout/` | Cerrar sesión |
| GET | `/profile/` | Obtener perfil |
| PUT | `/change-password/` | Cambiar contraseña |

### Ejercicios (`/api/v1/routines/exercises/`)
| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/` | Listar ejercicios |
| POST | `/` | Crear ejercicio (admin) |
| GET | `/:id/` | Detalle de ejercicio |
| PUT | `/:id/` | Actualizar ejercicio (admin) |
| DELETE | `/:id/` | Eliminar ejercicio (admin) |

### Rutinas (`/api/v1/routines/routines/`)
| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/` | Mis rutinas |
| POST | `/` | Crear rutina |
| GET | `/:id/` | Detalle de rutina |
| PUT | `/:id/` | Actualizar rutina |
| DELETE | `/:id/` | Eliminar rutina |
| GET | `/public/` | Rutinas públicas |
| GET | `/:id/exercises/` | Ejercicios de rutina |
| POST | `/:id/exercises/` | Agregar ejercicio a rutina |

### Entrenamientos (`/api/v1/workouts/logs/`)
| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/` | Mis entrenamientos |
| POST | `/` | Registrar entrenamiento |
| GET | `/:id/` | Detalle de entrenamiento |
| GET | `/stats/` | Estadísticas |
| GET | `/calendar/` | Datos del calendario |

### Progreso (`/api/v1/progress/`)
| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/` | Mi progreso |
| POST | `/` | Registrar progreso |
| GET | `/:id/` | Detalle de registro |
| GET | `/stats/` | Estadísticas de progreso |
| GET | `/chart_data/` | Datos para gráficas |

---

## 🐳 Docker

### Comandos Útiles

```bash
# Levantar todo
docker-compose up -d

# Reconstruir contenedores
docker-compose up --build -d

# Ver logs
docker-compose logs -f backend
docker-compose logs -f frontend

# Detener todo
docker-compose down

# Detener y eliminar volúmenes
docker-compose down -v

# Ejecutar comandos Django
docker-compose exec backend python manage.py migrate
docker-compose exec backend python manage.py createsuperuser
docker-compose exec backend python manage.py shell
```

---

## 🧪 Datos Iniciales

El sistema incluye 20 ejercicios de calistenia precargados:

- **Pecho:** Flexiones, Flexiones diamante, Flexiones archer
- **Espalda:** Dominadas, Remo invertido
- **Hombros:** Pike push-ups, Handstand push-ups
- **Brazos:** Fondos, Curl de bíceps en barra
- **Core:** Plancha, Leg raises, Dragon flag
- **Piernas:** Sentadillas, Pistol squats, Zancadas, Elevación de gemelos
- **Cuerpo completo:** Burpees, Muscle-up
- **Cardio:** Mountain climbers, Jumping jacks

---

## 📝 Notas de Producción

Para desplegar en producción:

1. Cambiar `SECRET_KEY` en `.env`
2. Establecer `DEBUG=False`
3. Configurar `ALLOWED_HOSTS` con los dominios reales
4. Usar HTTPS
5. Configurar backups de PostgreSQL
6. Considerar usar Redis para cache

---

## 👨‍💻 Desarrollado por Isaac Esteban Haro Torres

**Ingeniero en Sistemas · Full Stack Developer · Automatización · Data**

### 📞 Contacto

- 📧 **Email:** zackharo1@gmail.com
- 📱 **WhatsApp:** [+593 988055517](https://wa.me/593988055517)
- 💻 **GitHub:** [ieharo1](https://github.com/ieharo1)
- 🌐 **Portafolio:** [ieharo1.github.io](https://ieharo1.github.io/portafolio-isaac.haro/)

## 📄 Licencia

© 2026 Isaac Esteban Haro Torres - Todos los derechos reservados.
