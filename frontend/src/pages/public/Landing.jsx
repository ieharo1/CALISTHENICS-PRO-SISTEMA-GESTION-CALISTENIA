import { Link } from 'react-router-dom'
import {
  ArrowRight, BarChart3, CalendarDays, CreditCard, Dumbbell, Flame, ListChecks, ScanLine, ShieldCheck, Smartphone,
  Timer, Trophy, Users,
} from 'lucide-react'
import Logo from '../../components/Logo'
import ExerciseFigure from '../../components/ExerciseFigure'
import { Button } from '../../components/ui'

const FEATURES = [
  { icon: Users, title: 'Socios y fichas completas', text: 'Datos de contacto, emergencias, lesiones, objetivos y entrenador asignado. Busca por nombre, código o teléfono.' },
  { icon: CreditCard, title: 'Membresías y cobros', text: 'Planes por días o por visitas, descuentos, pagos parciales, congelamientos y alertas de vencimiento.' },
  { icon: ScanLine, title: 'Recepción en segundos', text: 'Registra la entrada con el código del socio y el sistema avisa si la membresía venció o se acabaron las visitas.' },
  { icon: CalendarDays, title: 'Clases y reservas', text: 'Horario semanal con cupos. Los socios reservan desde el celular y el entrenador marca la asistencia.' },
  { icon: ListChecks, title: 'Rutinas por días', text: 'Tus entrenadores arman planes semanales con series, repeticiones y descansos, y los asignan a cada socio.' },
  { icon: BarChart3, title: 'Panel del dueño', text: 'Ingresos del mes, socios activos, horas pico, cobros pendientes y quién vence esta semana.' },
]

const MEMBER = [
  { icon: Dumbbell, text: 'Entreno guiado con demostración animada de cada ejercicio' },
  { icon: Timer, text: 'Temporizador de descanso automático entre series' },
  { icon: Flame, text: 'Rachas semanales y meta de entrenos por semana' },
  { icon: Trophy, text: 'Récords personales, mapa de actividad y peso con meta' },
]

export default function Landing() {
  return (
    <div className="min-h-screen bg-ink-950 text-ink-100">
      <header className="sticky top-0 z-30 border-b border-ink-800/70 bg-ink-950/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
          <Logo />
          <nav className="flex items-center gap-2">
            <Link to="/unirme" className="hidden rounded-xl px-3 py-2 text-sm text-ink-300 hover:text-white sm:block">Soy socio</Link>
            <Link to="/entrar" className="rounded-xl px-3 py-2 text-sm text-ink-300 hover:text-white">Entrar</Link>
            <Link to="/crear-gimnasio"><Button size="sm">Crear mi gimnasio</Button></Link>
          </nav>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
        <div className="glow-brand absolute inset-0" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-16 lg:grid-cols-[1.1fr_1fr] lg:pt-24">
          <div className="animate-fade-up">
            <span className="chip bg-brand/15 text-brand"><ShieldCheck className="h-3.5 w-3.5" /> Hecho para gimnasios de Latinoamérica</span>
            <h1 className="mt-5 font-display text-5xl font-semibold leading-[1.05] tracking-tight text-white sm:text-6xl">
              Gestiona tu gimnasio. <span className="text-brand">Haz que tus socios vuelvan.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-ink-300">
              Calisthenics Pro une la administración del gimnasio con una app de entrenamiento para cada socio:
              membresías, recepción, clases, rutinas de tus entrenadores y progreso real, en un solo sistema.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/crear-gimnasio"><Button size="lg">Crear mi gimnasio <ArrowRight className="h-4 w-4" /></Button></Link>
              <Link to="/entrar"><Button size="lg" variant="secondary">Ver la demo</Button></Link>
            </div>
            <p className="mt-4 text-sm text-ink-500">Varios gimnasios o sedes en una sola cuenta · Roles de dueño, administrador, entrenador y socio</p>
          </div>
          <div className="relative">
            <div className="card relative mx-auto max-w-sm overflow-hidden p-5 shadow-2xl">
              <div className="flex items-center justify-between text-xs text-ink-400">
                <span>Push · pecho y hombros</span><span>Ejercicio 2 de 4</span>
              </div>
              <div className="mt-3 rounded-2xl border border-ink-800 bg-ink-850 p-3">
                <ExerciseFigure pattern="dip" className="mx-auto h-44 w-full" />
              </div>
              <p className="mt-4 font-display text-xl font-semibold text-white">Fondos en paralelas</p>
              <p className="text-xs text-ink-400">La última vez: 3 × 10 · +5 kg</p>
              <div className="mt-4 space-y-2">
                {[['1', '+5 kg', '10', true], ['2', '+5 kg', '10', true], ['3', '+5 kg', '9', false]].map(([n, w, r, done]) => (
                  <div key={n} className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm ${done ? 'bg-emerald-500/10 text-emerald-200' : 'bg-ink-800 text-ink-200'}`}>
                    <span className="w-6 text-ink-500">{n}</span><span>{w}</span><span>{r} reps</span>
                    <span className={`h-5 w-5 rounded-full ${done ? 'bg-emerald-500' : 'border border-ink-600'}`} />
                  </div>
                ))}
              </div>
              <div className="mt-4 flex items-center gap-3 rounded-xl bg-brand/15 px-3 py-2.5 text-sm">
                <Timer className="h-4 w-4 text-brand" />
                <span className="font-mono text-lg font-semibold text-white">1:24</span>
                <span className="text-ink-400">descanso</span>
                <div className="ml-auto h-1.5 w-20 overflow-hidden rounded-full bg-ink-700"><div className="h-full w-2/3 bg-brand" /></div>
              </div>
            </div>
            <div className="mx-auto mt-4 grid max-w-sm grid-cols-2 gap-4">
              <div className="card p-4">
                <p className="text-xs text-ink-400">Racha del socio</p>
                <p className="kpi flex items-center gap-1"><Flame className="h-6 w-6 text-brand" />12</p>
                <p className="text-xs text-ink-500">semanas seguidas</p>
              </div>
              <div className="card p-4">
                <p className="text-xs text-ink-400">Ingresos del mes</p>
                <p className="kpi">$1.920</p>
                <p className="text-xs text-emerald-300">+18% vs. mes anterior</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16">
        <p className="text-sm font-semibold uppercase tracking-[.2em] text-brand">Para el dueño y su equipo</p>
        <h2 className="mt-2 max-w-2xl font-display text-3xl font-semibold text-white sm:text-4xl">Todo lo que pasa en tu gimnasio, ordenado.</h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="card card-pad transition hover:border-ink-700">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand/15 text-brand"><Icon className="h-5 w-5" /></span>
              <h3 className="mt-4 font-semibold text-white">{title}</h3>
              <p className="mt-1.5 text-sm text-ink-400">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-y border-ink-800 bg-ink-900/50">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 lg:grid-cols-2">
          <div className="grid grid-cols-3 gap-3">
            {['push', 'pull', 'squat', 'core', 'lunge', 'hinge'].map((p) => (
              <div key={p} className="card aspect-square p-2"><ExerciseFigure pattern={p} className="h-full w-full" /></div>
            ))}
          </div>
          <div>
            <p className="text-sm font-semibold uppercase tracking-[.2em] text-brand">Para cada socio</p>
            <h2 className="mt-2 font-display text-3xl font-semibold text-white sm:text-4xl">Una app de entrenamiento con la marca de tu gimnasio.</h2>
            <p className="mt-4 text-ink-300">Tus socios ven la rutina que les asignó su entrenador, entrenan guiados ejercicio por ejercicio y miran cómo progresan. Más motivación, más constancia, más renovaciones.</p>
            <ul className="mt-6 space-y-3">
              {MEMBER.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-3 text-ink-200"><Icon className="h-5 w-5 text-brand" /> {text}</li>
              ))}
            </ul>
            <p className="mt-6 flex items-center gap-2 text-sm text-ink-400"><Smartphone className="h-4 w-4" /> Funciona en el navegador del celular y se instala como app.</p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16">
        <div className="card relative overflow-hidden p-8 sm:p-12">
          <div className="glow-brand absolute inset-0" />
          <div className="relative grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:items-center">
            <div>
              <h2 className="font-display text-3xl font-semibold text-white">Empieza hoy en 3 pasos</h2>
              <ol className="mt-6 grid gap-4 sm:grid-cols-3">
                {[['1', 'Crea tu gimnasio', 'Nombre, ciudad y listo. Te dejamos planes de ejemplo.'], ['2', 'Suma a tu gente', 'Invita a tu equipo y registra socios, o comparte tu código.'], ['3', 'Vende y entrena', 'Cobra membresías, controla la entrada y asigna rutinas.']].map(([n, t, d]) => (
                  <li key={n}>
                    <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand font-bold text-white">{n}</span>
                    <p className="mt-3 font-semibold text-white">{t}</p>
                    <p className="mt-1 text-sm text-ink-400">{d}</p>
                  </li>
                ))}
              </ol>
            </div>
            <div className="flex flex-col gap-3 lg:items-end">
              <Link to="/crear-gimnasio"><Button size="lg">Crear mi gimnasio <ArrowRight className="h-4 w-4" /></Button></Link>
              <Link to="/entrar" className="text-sm text-ink-400 hover:text-white">o prueba la demo con datos de ejemplo</Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-ink-800">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-8 text-sm text-ink-500 sm:flex-row">
          <Logo />
          <p>© {new Date().getFullYear()} Calisthenics Pro · Todos los derechos reservados</p>
        </div>
      </footer>
    </div>
  )
}
