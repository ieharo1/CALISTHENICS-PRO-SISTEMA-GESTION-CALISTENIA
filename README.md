# Calisthenics Pro - Sistema de Gestión de Calistenia

Sistema completo de gestión de calistenia con arquitectura moderna desacoplada. Permite crear rutinas, registrar entrenamientos, y seguir el progreso personal.

---

## 📋 Características

### Backend (Django REST API)
- API RESTful con Django REST Framework
- Autenticación JWT (login, registro, refresh tokens)
- Apps modulares: Users, Routines, Workouts, Progress
- CRUD completo para todas las entidades
- Filtros, búsqueda y paginación
- Permisos por usuario
- PostgreSQL como base de datos

### Frontend (React + Vite)
- React 18 con Vite
- TailwindCSS para estilos
- Zustand para estado global
- Rutas protegidas con autenticación JWT
- Páginas: Login, Registro, Dashboard, Rutinas, Ejercicios, Entrenamientos, Progreso, Perfil
- Gráficas de progreso con Recharts
- Diseño responsive

### DevOps
- Docker y Docker Compose
- Nginx como proxy inverso
- Variables de entorno (.env)

---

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

---

## 🚀 Instalación y Ejecución

### Requisitos Previos
- Docker y Docker Compose
- Git

### 1. Clonar el Repositorio

```bash
git clone <repository-url>
cd professional-network-data-extractor
```

### 2. Configurar Variables de Entorno

```bash
# Copiar archivo de ejemplo
cp .env.example .env

# Editar el archivo .env con tus valores
```

### 3. Levantar el Sistema con Docker

```bash
# Construir y levantar todos los servicios
docker-compose up --build -d

# Ver los logs
docker-compose logs -f
```

### 4. Cargar Datos Iniciales (Ejercicios)

```bash
# Ejecutar el comando para cargar ejercicios de ejemplo
docker-compose exec backend python manage.py loaddata apps/routines/fixtures/exercises.json
```

### 5. Crear Superusuario (Opcional)

```bash
docker-compose exec backend python manage.py createsuperuser
```

### 6. Acceder al Sistema

- **Frontend:** http://localhost
- **Backend API:** http://localhost:8000/api/v1/
- **Admin Django:** http://localhost:8000/admin/

---

## 🔧 Desarrollo Local (sin Docker)

### Backend

```bash
cd backend

# Crear entorno virtual
python -m venv venv
source venv/bin/activate  # Linux/Mac
# o venv\Scripts\activate  # Windows

# Instalar dependencias
pip install -r requirements.txt

# Configurar base de datos PostgreSQL
# Crear la base de datos y configurar .env

# Ejecutar migraciones
python manage.py migrate

# Cargar datos iniciales
python manage.py loaddata apps/routines/fixtures/exercises.json

# Crear superusuario
python manage.py createsuperuser

# Ejecutar servidor
python manage.py runserver
```

### Frontend

```bash
cd frontend

# Instalar dependencias
npm install

# Ejecutar servidor de desarrollo
npm run dev
```

---

## 📁 Estructura del Proyecto

```
professional-network-data-extractor/
├── backend/                    # API Django
│   ├── apps/
│   │   ├── users/             # Usuarios y autenticación
│   │   ├── routines/          # Rutinas y ejercicios
│   │   ├── workouts/          # Registros de entrenamiento
│   │   └── progress/          # Seguimiento de progreso
│   ├── config/                # Configuración Django
│   ├── manage.py
│   ├── requirements.txt
│   ├── Dockerfile
│   └── .env.example
├── frontend/                   # Aplicación React
│   ├── src/
│   │   ├── api/               # Servicios API (axios)
│   │   ├── components/        # Componentes reutilizables
│   │   ├── pages/             # Páginas de la aplicación
│   │   ├── store/             # Estado global (Zustand)
│   │   ├── hooks/             # Hooks personalizados
│   │   └── routes/            # Rutas y protección
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── Dockerfile
├── docker-compose.yml
├── .env.example
└── README.md
```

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

```
```

## 👨‍💻 Desarrollado por Isaac Esteban Haro Torres

**Ingeniero en Sistemas · Full Stack Developer · Automatización · Data**

### 📞 Contacto

- 📧 **Email:** zackharo1@gmail.com
- 📱 **WhatsApp:** [+593 988055517](https://wa.me/593988055517)
- 💻 **GitHub:** [ieharo1](https://github.com/ieharo1)
- 🌐 **Portafolio:** [ieharo1.github.io](https://ieharo1.github.io/portafolio-isaac.haro/)

---

## 📄 Licencia

© 2026 Isaac Esteban Haro Torres - Todos los derechos reservados.
