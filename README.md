<p align="center">
  <img src="docs/assets/banner.svg" alt="Calisthenics Pro" width="100%">
</p>

<p align="center"><b>El software para gimnasios que une la administración con una app de entreno para cada socio.</b></p>

<p align="center">
Socios, membresías y cobros, recepción con control de acceso, clases con reservas, rutinas por días armadas por tus entrenadores y, para cada socio, entreno guiado con la técnica de cada ejercicio ilustrada y animada, temporizador de descanso, rachas, récords y peso con meta. Varios gimnasios o sedes en un mismo sistema, cada uno con su marca. Se levanta con <code>docker compose up</code>.
</p>

<p align="center">
  <img alt="Licencia" src="https://img.shields.io/badge/licencia-todos%20los%20derechos%20reservados-lightgrey">
  <img alt="Multi-gimnasio" src="https://img.shields.io/badge/multi--gimnasio-SaaS-F97316">
  <img alt="Django" src="https://img.shields.io/badge/Django-5.2-092E20?logo=django&logoColor=white">
  <img alt="DRF" src="https://img.shields.io/badge/DRF-3.15-A30000?logo=django&logoColor=white">
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white">
  <br>
  <img alt="React" src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black">
  <img alt="Vite" src="https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white">
  <img alt="TailwindCSS" src="https://img.shields.io/badge/Tailwind-3-06B6D4?logo=tailwindcss&logoColor=white">
  <img alt="Docker" src="https://img.shields.io/badge/Docker-compose-2496ED?logo=docker&logoColor=white">
  <img alt="CI" src="https://github.com/ieharo1/CALISTHENICS-PRO-SISTEMA-GESTION-CALISTENIA/actions/workflows/ci.yml/badge.svg">
</p>

<table>
  <tr>
    <td width="33%"><img src="docs/screenshots/app-inicio.png" alt="Inicio del socio"></td>
    <td width="33%"><img src="docs/screenshots/app-descanso.png" alt="Entreno guiado con temporizador de descanso"></td>
    <td width="33%"><img src="docs/screenshots/app-estadisticas.png" alt="Estadísticas del socio"></td>
  </tr>
  <tr>
    <td align="center"><b>Inicio</b> · semana, entreno de hoy, racha y peso</td>
    <td align="center"><b>Entreno guiado</b> · demostración, series y descanso</td>
    <td align="center"><b>Estadísticas</b> · mapa de actividad, gráficas y récords</td>
  </tr>
</table>

<p align="center"><img src="docs/screenshots/panel.png" alt="Panel del dueño del gimnasio" width="100%"></p>
<p align="center"><b>Panel del gimnasio</b> · socios activos, entradas, ingresos, cobros pendientes, vencimientos, horas pico y planes vigentes.</p>

---

## 💡 ¿Por qué?

Casi todos los gimnasios usan una hoja de cálculo para cobrar y otra app distinta (o ninguna) para que sus socios entrenen. **Calisthenics Pro hace las dos cosas en un solo sistema**: el dueño controla membresías, pagos y asistencia, el entrenador arma y asigna rutinas, y el socio las sigue desde su celular con la marca del gimnasio. Socios que ven su progreso vuelven más y renuevan más.

## ✨ Funciones

### Para el dueño y su equipo

| | |
|---|---|
| 🏢 **Multi-gimnasio** | Cada gimnasio es un espacio aislado con su marca, moneda y zona horaria. Una misma cuenta puede manejar varios gimnasios. |
| 📍 **Sedes** | Cada gimnasio puede tener varias sedes. Socios, clases, entradas, pagos y reportes se filtran por sede, el panel compara las sedes y cada plan vale en todas o solo en algunas. El personal puede quedar limitado a su sede. |
| 👥 **Roles y permisos** | Dueño, administrador, recepción, entrenador y socio. El dueño marca en una tabla qué puede hacer cada rol (vender, cobrar, dejar pasar sin membresía, ver ingresos, editar planes…) y el menú se adapta solo. |
| 🪪 **Socios** | Ficha completa: contacto, cédula, emergencias, lesiones, objetivos, entrenador asignado y notas internas. Búsqueda por nombre, código o teléfono. Exportación a CSV. |
| 💳 **Membresías y pagos** | Planes por días o por número de visitas, descuentos, pagos parciales, saldos, renovaciones que empiezan al terminar la anterior y congelamientos que alargan el plan. Los cobros se registran a mano: **no hay pasarela de pago conectada**. |
| 🚪 **Recepción** | Registra la entrada escaneando el pase QR del socio (con la cámara o un lector USB), con su código o su nombre. El sistema avisa al instante si la membresía venció, está congelada o se acabaron las visitas, y permite vender el plan ahí mismo. |
| 🗓️ **Clases** | Horario semanal con cupos, sala y entrenador. Los socios reservan desde el celular y el entrenador marca la asistencia. |
| 📋 **Rutinas** | Rutinas por días de la semana con series, rango de repeticiones, descanso y peso objetivo. Se duplican y se asignan a uno o varios socios con un mensaje del entrenador. |
| 📊 **Panel** | Socios activos, entradas del día, ingresos del mes, cobros pendientes, quién vence esta semana, clases de hoy, horas pico, ingresos por mes y mezcla de planes. |
| 📈 **Reportes** | Ingresos, entradas, membresías vendidas, clases más reservadas y desgloses por forma de pago, plan y sede para cualquier rango de fechas, con descarga en CSV. |
| 🕵️ **Historial de cambios** | Quién vendió, cobró, editó una ficha, dejó pasar a alguien sin membresía o cambió permisos, con fecha, sede y el antes y después. |
| 🔔 **Avisos** | Campana con membresías por vencer o vencidas, cumpleaños del día y socios nuevos. |
| 👑 **Planes VIP** | Planes marcados como VIP con sus beneficios; los socios VIP se distinguen en recepción, en su pase y en la lista de socios. |
| 🛒 **Tienda** | Punto de venta para suplementos, bebidas, ropa y accesorios, con inventario por sede (ingresos, ajustes con motivo, traslados entre sedes y movimientos), aviso de poco stock, descuento VIP automático y pedidos que los socios reservan desde la app y pagan al retirar. Los cobros se registran a mano: **no hay pasarela de pago conectada**. |
| 🧾 **Facturación electrónica (pruebas)** | Facturas del SRI de Ecuador para la tienda y las membresías: XML versión 1.1.0, clave de acceso de 49 dígitos, validación de cédula y RUC, RIDE imprimible con código de barras y descarga del XML. **Solo ambiente de pruebas:** la firma es de prueba, la autorización es simulada y nada se envía al SRI. |
| 🧑‍🔧 **Personal** | Fichas de recepción, entrenadores, limpieza y mantenimiento; horarios semanales con detección de cruces; marcación de entrada y salida desde recepción o desde la cuenta de cada uno; atrasos, faltas, horas trabajadas y valor a pagar de referencia. |
| 📣 **Comunidad** | Muro de novedades, promociones con código y vigencia, y eventos con cupos e inscripción, para todas las sedes, una sede o solo VIP. Auspiciantes con sus beneficios. Calificaciones con estrellas de clases, entrenadores y productos, con promedio, distribución y comentarios que se pueden ocultar. |
| 🔔 **Notificaciones** | Campana con avisos y notificaciones; correo para novedades, pedidos, facturas y recordatorios de vencimiento y cumpleaños. **El correo viene en modo de prueba:** se escribe en la consola del servidor, queda en un registro dentro de la app y no se envía a nadie hasta configurar un servidor de correo. |
| 🧲 **Prospectos** | Embudo de ventas: nuevos, contactados, clase de prueba agendada y los que vinieron a probar. Seguimientos con fecha (WhatsApp, llamada, visita), clase de prueba en el horario real, motivo cuando se pierde, conversión y de dónde llegan. Un clic los inscribe como socios. |
| 🔗 **Página de clase gratis** | Enlace público del gimnasio (`/prueba/tu-gimnasio`) con horario, planes y un formulario corto. Cada pedido entra como prospecto y avisa al equipo. |
| ❤️‍🩹 **Retención** | Socios con plan vigente que dejaron de venir, planes por renovar y socios que se fueron, con avisos en un clic (en la app y por correo de prueba). Ingreso mensual recurrente, bajas, renovación y la evolución de altas y bajas por mes. |
| ⏳ **Lista de espera** | Si una clase está llena, el socio se anota en la fila. Cuando alguien cancela, el primero entra solo y le llega el aviso. |
| 📥 **Importar socios** | Sube un Excel o CSV de tu sistema anterior, revisa fila por fila los errores (correo o cédula repetida, fecha inválida, plan o sede que no existe) y carga solo las filas buenas, con su membresía si viene en el archivo. |
| 🖥️ **Modo kiosko** | Pantalla para una tablet en la entrada: el socio muestra su QR a la cámara o escribe su código o cédula y el sistema le da la bienvenida o le pide pasar por recepción. |
| 🏅 **Medallas y ranking** | 16 medallas de bronce, plata y oro por entradas, entrenos, rachas, repeticiones, clases y antigüedad, con aviso al desbloquearlas. Ranking del mes, del año o de siempre por puntos, entradas, entrenos o clases; los socios ven solo nombre e inicial y pueden ocultarse. |
| 🔎 **Buscador global** | Ctrl+K (o ⌘K) busca socios, prospectos, productos, clases, rutinas, ejercicios, facturas y páginas, respetando lo que cada rol puede ver. |
| 🚀 **Primeros pasos** | Un gimnasio nuevo empieza con una guía de siete pasos (datos, sedes, planes, clases, equipo, socios y facturación) y su avance en el panel. |
| 📲 **App instalable** | Se instala en el celular como app, con ícono, accesos directos al pase, al entreno y a las clases, y abre aunque falle la conexión. Los datos siempre vienen frescos del servidor. |
| ✉️ **Invitaciones** | Enlace para que cada socio o entrenador cree su contraseña, listo para copiar o mandar por WhatsApp. Los socios también pueden unirse con el código del gimnasio. |

### Para cada socio

| | |
|---|---|
| 📅 **Plan semanal** | La semana con los días planeados y los entrenos hechos, el entreno de hoy (o el próximo) y el mensaje del entrenador. |
| 🏋️ **Entreno guiado** | Ejercicio por ejercicio con una ilustración que alterna la postura inicial y final, series con peso y repeticiones, “la última vez” de cada ejercicio, pasos para hacerlo bien y temporizador de descanso con aviso. |
| 🔥 **Rachas** | Semanas seguidas entrenando y meta de entrenos por semana. |
| ⚖️ **Peso, medidas e IMC** | Registro de peso con gráfica y meta, IMC con su categoría de la OMS, evaluaciones físicas (grasa, músculo, cintura, cadera…) e historial que también puede cargar el entrenador. |
| 🥗 **Plan de nutrición** | El entrenador arma el plan con calorías, proteína, carbohidratos, grasas, agua y comidas del día; el sistema sugiere las calorías con la fórmula de Mifflin-St Jeor según peso, estatura, edad, actividad y objetivo. |
| 🎟️ **Pase de entrada** | Código QR personal que cambia cada minuto para entrar mostrando el celular. |
| 🛍️ **Tienda en la app** | Catálogo con carrito: el socio reserva, ve su descuento VIP, paga y retira en recepción, y consulta sus compras y facturas. |
| 📰 **Novedades y estrellas** | El socio ve el muro, da me gusta, se inscribe en eventos, copia códigos de promociones y de auspiciantes, y califica las clases a las que fue, a sus entrenadores y lo que compró. Elige si quiere recibir correos. |
| 👑 **Club VIP** | Beneficios del plan, descuento en la tienda, productos exclusivos y pases de invitado con código QR que recepción valida una sola vez. |
| 🏆 **Estadísticas** | Mapa de actividad del último año, volumen y series por semana, músculos trabajados y récords personales con 1RM estimado. |
| 📚 **Biblioteca** | 64 ejercicios de calistenia y gimnasio, 49 de ellos ilustrados, con nivel, equipo y pasos. Cada gimnasio puede sumar los suyos. |

## 🖼️ Más capturas

| | |
|---|---|
| <img src="docs/screenshots/socios.png" alt="Lista de socios"> | <img src="docs/screenshots/ficha-socio.png" alt="Ficha del socio"> |
| **Socios** con estado de membresía | **Ficha** con membresía, pagos y visitas |
| <img src="docs/screenshots/recepcion-denegada.png" alt="Recepción"> | <img src="docs/screenshots/membresias.png" alt="Planes"> |
| **Recepción** avisa si no puede pasar | **Planes** y caja |
| <img src="docs/screenshots/clases.png" alt="Clases"> | <img src="docs/screenshots/rutina.png" alt="Rutina"> |
| **Clases** con cupos de la semana | **Rutina** por días lista para asignar |
| <img src="docs/screenshots/ejercicios.png" alt="Biblioteca de ejercicios"> | <img src="docs/screenshots/landing.png" alt="Portada"> |
| **Biblioteca** con demostraciones | **Portada** para vender el sistema |
| <img src="docs/screenshots/reportes.png" alt="Reportes"> | <img src="docs/screenshots/historial.png" alt="Historial de cambios"> |
| **Reportes** por fechas y por sede | **Historial** de quién hizo qué |
| <img src="docs/screenshots/sedes.png" alt="Sedes"> | <img src="docs/screenshots/permisos.png" alt="Roles y permisos"> |
| **Sedes** del gimnasio | **Permisos** de cada rol |
| <img src="docs/screenshots/nutricion-socio.png" alt="Nutrición en la ficha"> | <img src="docs/screenshots/recepcion.png" alt="Recepción con QR"> |
| **Nutrición e IMC** en la ficha del socio | **Recepción** con pase QR |
| <img src="docs/screenshots/tienda-vender.png" alt="Tienda"> | <img src="docs/screenshots/tienda-inventario.png" alt="Inventario"> |
| **Tienda** para vender en el mostrador | **Inventario** por sede |
| <img src="docs/screenshots/factura-ride.png" alt="Factura de pruebas"> | <img src="docs/screenshots/personal-horarios.png" alt="Horarios del personal"> |
| **Factura** de pruebas con su RIDE | **Horarios** del personal |
| <img src="docs/screenshots/prospectos.png" alt="Prospectos"> | <img src="docs/screenshots/retencion.png" alt="Retención"> |
| **Prospectos**: embudo de ventas con clases de prueba | **Retención**: quién deja de venir y quién debe renovar |
| <img src="docs/screenshots/kiosko.png" alt="Modo kiosko"> | <img src="docs/screenshots/landing.png" alt="Portada"> |
| **Modo kiosko** en la entrada | **Portada** con todos los módulos |
| <img src="docs/screenshots/clase-gratis.png" alt="Página de clase gratis"> | <img src="docs/screenshots/lista-espera.png" alt="Lista de espera"> |
| **Página pública** para pedir una clase gratis | **Lista de espera** de una clase llena |
| <img src="docs/screenshots/ranking.png" alt="Ranking"> | <img src="docs/screenshots/buscador.png" alt="Buscador global"> |
| **Ranking** de los socios más constantes | **Buscador** con Ctrl+K |
| <img src="docs/screenshots/primeros-pasos.png" alt="Primeros pasos"> | <img src="docs/screenshots/importar-socios.png" alt="Importar socios"> |
| **Primeros pasos** de un gimnasio nuevo | **Importar** desde Excel |
| <img src="docs/screenshots/comunidad.png" alt="Comunidad"> | <img src="docs/screenshots/comunidad-calificaciones.png" alt="Calificaciones"> |
| **Comunidad**: novedades, promociones y eventos | **Calificaciones** de clases, entrenadores y productos |

<p align="center">
  <img src="docs/screenshots/app-entreno.png" alt="Entreno guiado" width="24%">
  <img src="docs/screenshots/app-resumen.png" alt="Resumen del entreno" width="24%">
  <img src="docs/screenshots/app-peso.png" alt="Peso" width="24%">
  <img src="docs/screenshots/app-clases.png" alt="Reservas de clases" width="24%">
</p>
<p align="center">
  <img src="docs/screenshots/app-pase.png" alt="Pase QR" width="24%">
  <img src="docs/screenshots/app-nutricion.png" alt="Nutrición" width="24%">
  <img src="docs/screenshots/app-tienda.png" alt="Tienda en la app" width="24%">
  <img src="docs/screenshots/app-vip.png" alt="Club VIP" width="24%">
</p>
<p align="center">
  <img src="docs/screenshots/app-novedades.png" alt="Novedades" width="24%">
  <img src="docs/screenshots/app-notificaciones.png" alt="Notificaciones" width="24%">
  <img src="docs/screenshots/app-calificar.png" alt="Calificar clases" width="24%">
  <img src="docs/screenshots/app-auspiciantes.png" alt="Auspiciantes" width="24%">
</p>
<p align="center">
  <img src="docs/screenshots/app-lista-espera.png" alt="Lista de espera" width="24%">
  <img src="docs/screenshots/app-logros.png" alt="Logros" width="24%">
  <img src="docs/screenshots/app-medallas.png" alt="Medallas" width="24%">
  <img src="docs/screenshots/app-ranking.png" alt="Ranking en la app" width="24%">
</p>

---

## 🚀 Pruébalo en 1 minuto

```bash
git clone https://github.com/ieharo1/CALISTHENICS-PRO-SISTEMA-GESTION-CALISTENIA.git
cd CALISTHENICS-PRO-SISTEMA-GESTION-CALISTENIA
cp .env.example .env        # cambia SECRET_KEY y las contraseñas
docker compose up -d --build
```

Abre **http://localhost**. Con `SEED_DEMO=1` (por defecto) se crea el gimnasio de ejemplo **Fuerza Urbana** con 47 socios, pagos de varios meses, asistencias, clases, rutinas y entrenos. La pantalla de entrada tiene botones para probar cada rol:

| Rol | Correo | Contraseña |
|---|---|---|
| Dueño | `dueno@demo.com` | `demo12345` |
| Administradora | `admin@demo.com` | `demo12345` |
| Recepción La Carolina | `recepcion@demo.com` | `demo12345` |
| Recepción Cumbayá | `recepcion.cumbaya@demo.com` | `demo12345` |
| Entrenador | `entrenador@demo.com` | `demo12345` |
| Socio | `socio@demo.com` | `demo12345` |

Código para que nuevos socios se unan: **FUERZA**. En producción pon `SEED_DEMO=0` y crea tu gimnasio desde **Crear mi gimnasio**.

## 🧑‍💻 Desarrollo local (sin Docker)

```bash
# Backend: Django con SQLite
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
export DB_ENGINE=sqlite DEBUG=True
python manage.py migrate
python manage.py seed_demo          # opcional: datos de ejemplo
python manage.py runserver

# Frontend: Vite en http://localhost:5173 (usa /api del backend en el puerto 8000)
cd frontend
npm install
npm run dev
```

## ✅ Pruebas

```bash
cd backend && DB_ENGINE=sqlite python manage.py test apps    # 123 pruebas de la API
cd frontend && npm run lint && npm test && npm run build      # 21 pruebas del frontend
```

Cada push y pull request corre las pruebas en GitHub Actions, con el backend sobre PostgreSQL real.

## 🏗️ Arquitectura

```
┌──────────────┐  /api/v1 + JWT + X-Gym-ID  ┌──────────────────────────┐      ┌────────────┐
│ React + Vite │ ─────────────────────────▶ │ Django 5 + DRF           │ ───▶ │ PostgreSQL │
│ (nginx)      │                            │ un esquema, datos por    │      └────────────┘
└──────────────┘                            │ gimnasio (multi-inquilino)│
                                            └──────────────────────────┘
```

- **Multi-inquilino por gimnasio:** cada registro pertenece a un gimnasio y las vistas filtran siempre por el gimnasio activo, que llega en la cabecera `X-Gym-ID` (opcional si la persona está en un solo gimnasio). Hay pruebas que verifican que un gimnasio no ve datos de otro.
- **Roles por gimnasio:** una persona puede ser dueña en un gimnasio y socia en otro.
- **Documentación de la API:** Swagger en `/api/v1/docs/` y esquema OpenAPI en `/api/v1/schema/`.
- **Salud:** `/api/v1/health/` para monitoreo.

| App | Qué contiene |
|---|---|
| `core` | Resolución del gimnasio activo, permisos por rol, errores uniformes y el comando `seed_demo`. |
| `users` | Cuenta con inicio de sesión por correo, registro de gimnasios, unión con código e invitaciones. |
| `gyms` | Gimnasio, personas y roles, panel del dueño e inicio del socio. |
| `memberships` | Planes, membresías vendidas y pagos registrados a mano. |
| `attendance` | Entradas con validación de membresía y de visitas. |
| `classes` | Horario semanal y reservas. |
| `routines` | Biblioteca de ejercicios, rutinas por días y asignaciones. |
| `workouts` | Sesiones guiadas con series reales, rachas, récords y estadísticas. |
| `progress` | Peso corporal y evaluaciones físicas. |

### Rutas principales de la API

| Ruta | Para qué |
|---|---|
| `POST /auth/register-gym/` | Crear un gimnasio con su dueño (deja 4 planes de ejemplo). |
| `POST /auth/login/` · `/auth/join/` · `/auth/accept-invite/` | Entrar, unirse con código, activar una invitación. |
| `GET /gym/dashboard/` · `/gym/home/` | Panel del gimnasio · inicio del socio. |
| `/gym/members/` | Socios y equipo, filtros por estado, `invite`, `export`. |
| `/plans/` · `/subscriptions/` · `/payments/` | Planes, ventas (`freeze`, `unfreeze`) y caja (`summary`). |
| `/checkins/` | Registrar entradas (`today`). |
| `/classes/` (`week`) · `/bookings/` (`attend`) | Horario y reservas. |
| `/exercises/` (`history`) · `/routines/` (`assign`, `duplicate`) · `/assignments/` | Ejercicios y rutinas. |
| `/workouts/` (`start`, `finish`, `stats`) | Entrenos guiados y estadísticas. |
| `/measurements/` (`summary`) | Peso y medidas. |
| `/gym/branches/` · `/gym/permissions/` · `/gym/audit/` | Sedes, permisos por rol e historial de cambios. |
| `/gym/reports/` (`export`) · `/gym/alerts/` · `/gym/me/pass/` | Reportes con CSV, avisos y pase QR del socio. |
| `/nutrition-plans/` (`mine`, `suggest`) | Planes de nutrición con macros y comidas. |
| `/store/products/` (`restock`, `adjust`, `transfer`, `movements`) · `/store/orders/` (`quote`, `pay`, `cancel`, `summary`) | Tienda e inventario por sede. |
| `/invoices/` (`authorize`, `void`, `xml`, `prefill`) · `/invoices/settings/` | Facturación electrónica en ambiente de pruebas. |
| `/staff/employees/` (`clock`, `summary`) · `/staff/shifts/` · `/staff/time-entries/` · `/staff/me/` | Personal, horarios y marcaciones. |
| `/vip/` · `/vip/guest-passes/` · `/guest-passes/redeem/` | Club VIP y pases de invitado. |
| `/posts/` (`like`, `rsvp`, `attendees`) · `/sponsors/` · `/ratings/` (`mine`, `summary`, `hide`) | Novedades, promociones, eventos, auspiciantes y calificaciones. |
| `/notifications/` (`read`, `read_all`, `preferences`) · `/notifications/emails/` · `/notifications/reminders/` | Notificaciones, registro de correos y recordatorios. |
| `/leads/` (`activity`, `activities`, `convert`, `summary`) · `/public/gyms/<slug>/` | Prospectos, seguimientos y la página pública de clase gratis. |
| `/retention/` · `/retention/nudge/` | Socios en riesgo, por renovar y para recuperar, con sus números y avisos. |
| `/waitlist/` | Lista de espera de clases llenas. |
| `/members-import/` (`template/`) | Importar socios desde Excel o CSV con vista previa. |
| `/achievements/` · `/ranking/` | Medallas del socio y ranking por puntos, entradas, entrenos o clases. |
| `/gym/search/` · `/gym/setup/` | Buscador global y primeros pasos del gimnasio. |

## ⚙️ Variables de entorno

| Variable | Para qué | Por defecto |
|---|---|---|
| `SECRET_KEY` | Clave de Django. **Cámbiala.** | — |
| `DEBUG` | Modo desarrollo | `False` |
| `DB_ENGINE` | `postgres` o `sqlite` | `postgres` |
| `DB_NAME` / `DB_USER` / `DB_PASSWORD` / `DB_HOST` | Conexión a PostgreSQL | `calisthenics_db` / `postgres` |
| `ALLOWED_HOSTS` · `CORS_ALLOWED_ORIGINS` · `CSRF_TRUSTED_ORIGINS` | Dominios permitidos | localhost |
| `FRONTEND_URL` | URL pública, para los enlaces de invitación | `http://localhost` |
| `TIME_ZONE` | Zona horaria del servidor (cada gimnasio tiene la suya) | `America/Guayaquil` |
| `SEED_DEMO` | `1` crea el gimnasio de ejemplo al arrancar | `1` en Docker |
| `SECURE_SSL_REDIRECT` · `SECURE_HSTS_SECONDS` | Endurecer HTTPS detrás de un proxy | apagado |
| `EMAIL_BACKEND` | Cómo salen los correos. Por defecto se escriben en la consola y no se envía nada; para enviarlos usa `django.core.mail.backends.smtp.EmailBackend` | consola |
| `EMAIL_HOST` · `EMAIL_PORT` · `EMAIL_HOST_USER` · `EMAIL_HOST_PASSWORD` · `EMAIL_USE_TLS` · `DEFAULT_FROM_EMAIL` | Servidor SMTP | — |

## 📝 Para producción

1. Pon una `SECRET_KEY` larga y `DEBUG=False`.
2. Ajusta `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS` y `FRONTEND_URL` a tu dominio.
3. Sirve todo por HTTPS (por ejemplo detrás de Caddy, Traefik o un balanceador) y activa `SECURE_SSL_REDIRECT`.
4. Pon `SEED_DEMO=0`.
5. Programa respaldos de PostgreSQL.
6. Crea un superusuario para el admin de Django: `docker compose exec backend python manage.py createsuperuser`.

> Desde la versión 2.0 la base de datos empieza de cero (las migraciones se rehicieron para el modelo multi-gimnasio). Una instalación de la versión 1 necesita una base nueva.

## 🗺️ Lo que viene

- Cobro en línea de membresías con una pasarela de pago (hoy los pagos se registran a mano).
- Facturación electrónica en producción (certificado .p12 del gimnasio y servicios web del SRI).
- Envío real de correos con un servidor SMTP y avisos por WhatsApp.
- Fotos de ejercicios y videos propios del gimnasio.
- Guardar el entreno sin conexión y enviarlo al volver la señal.
- Planes de suscripción del software para cobrar a cada gimnasio.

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

### Ilustraciones de ejercicios

Las ilustraciones de `frontend/public/ejercicios/` son de [Everkinetic](https://github.com/everkinetic/data) y se usan sin cambios bajo la licencia [Creative Commons Atribución-CompartirIgual 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.es). Esa licencia cubre solo esas imágenes, no el resto del código; los detalles están en [`frontend/public/ejercicios/LICENSE.md`](frontend/public/ejercicios/LICENSE.md). La app muestra el crédito junto a cada ilustración.
