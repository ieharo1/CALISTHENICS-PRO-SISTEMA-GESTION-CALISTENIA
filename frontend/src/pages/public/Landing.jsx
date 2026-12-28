import { Link } from 'react-router-dom'
import {
  ArrowRight, BarChart3, CalendarDays, Check, CreditCard, Flame, ListChecks, ScanLine, Smartphone, Timer, Trophy, Users,
} from 'lucide-react'
import Logo from '../../components/Logo'
import ExerciseMedia, { MediaCredit } from '../../components/ExerciseMedia'
import { Button } from '../../components/ui'
import { SHOWCASE } from '../../lib/showcase'

const FEATURES = [
  { icon: Users, title: 'Socios con ficha completa', text: 'Contacto, emergencias, lesiones, objetivos y entrenador asignado. Búscalos por nombre, código o teléfono.' },
  { icon: CreditCard, title: 'Membresías y cobros', text: 'Planes por días o por visitas, descuentos, pagos parciales, congelamientos y avisos de vencimiento.' },
  { icon: ScanLine, title: 'Recepción en segundos', text: 'Registra la entrada con el código del socio. El sistema avisa si la membresía venció o no quedan visitas.' },
  { icon: CalendarDays, title: 'Clases con cupos', text: 'Horario semanal con reservas desde el celular. El entrenador marca quién asistió.' },
  { icon: ListChecks, title: 'Rutinas por días', text: 'Tus entrenadores arman planes con series, repeticiones y descansos, y los asignan a cada socio.' },
  { icon: BarChart3, title: 'Panel del dueño', text: 'Ingresos del mes, socios activos, horas pico, cobros pendientes y quién vence esta semana.' },
]

const MEMBER = [
  { icon: Timer, text: 'Entreno guiado con la técnica ilustrada y descanso automático' },
  { icon: Flame, text: 'Rachas semanales y meta de entrenos' },
  { icon: Trophy, text: 'Récords personales, mapa de actividad y peso con meta' },
]

function PhoneMock() {
  const ex = SHOWCASE[1]
  return (
    <div className="relative mx-auto w-[300px] rounded-[44px] bg-ink-800 p-2.5 shadow-[0_40px_80px_-30px_rgba(0,0,0,.9)] ring-1 ring-white/10 sm:w-[320px]">
      <div className="overflow-hidden rounded-[36px] bg-ink-950">
        <div className="flex items-center justify-between px-5 pb-2 pt-4">
          <div>
            <p className="text-[11px] font-semibold text-white">Push · pecho y hombros</p>
            <p className="text-[10px] text-ink-400">5 de 13 series</p>
          </div>
          <p className="num text-2xl text-white">18:42</p>
        </div>
        <div className="mx-5 h-[3px] rounded-full bg-white/10"><div className="h-full w-[38%] rounded-full bg-brand" /></div>
        <div className="p-4">
          <ExerciseMedia exercise={ex} className="aspect-[4/3] w-full" rounded="rounded-[22px]" />
          <p className="mt-3 font-display text-[28px] font-bold leading-none text-white">{ex.name}</p>
          <p className="mt-1 text-[11px] text-ink-400">La última vez: 3 × 10 con 5 kg</p>
          <div className="mt-3 space-y-1.5">
            {[['1', '5', '10', true], ['2', '5', '10', true], ['3', '5', '9', false]].map(([n, w, r, done]) => (
              <div key={n} className={`flex items-center gap-2 rounded-xl p-1.5 text-white ${done ? 'bg-emerald-500/[0.14] ring-1 ring-emerald-400/30' : 'bg-ink-900 ring-1 ring-white/[0.06]'}`}>
                <span className={`num w-6 text-center text-lg ${done ? 'text-emerald-300' : 'text-ink-400'}`}>{n}</span>
                <span className="num flex-1 rounded-lg bg-ink-950/60 py-1 text-center text-lg">{w}</span>
                <span className="num flex-1 rounded-lg bg-ink-950/60 py-1 text-center text-lg">{r}</span>
                <span className={`grid h-8 w-8 place-items-center rounded-lg ${done ? 'bg-emerald-400 text-ink-950' : 'bg-white/[0.06] text-ink-500'}`}><Check className="h-4 w-4" strokeWidth={3} /></span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-ink-850 p-2.5 ring-1 ring-brand/40">
            <Timer className="h-4 w-4 text-brand" />
            <span className="num text-2xl leading-none text-white">1:24</span>
            <span className="text-[11px] text-ink-400">descanso</span>
            <span className="ml-auto rounded-lg bg-brand px-2.5 py-1 text-[11px] font-bold text-white">Saltar</span>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function Landing() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-ink-950 text-ink-100">
      <header className="sticky top-0 z-30 border-b border-white/[0.05] bg-ink-950/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
          <Logo />
          <nav className="flex items-center gap-1 sm:gap-2">
            <Link to="/unirme" className="hidden rounded-xl px-3 py-2 text-sm font-medium text-ink-300 hover:text-white sm:block">Soy socio</Link>
            <Link to="/entrar" className="rounded-xl px-3 py-2 text-sm font-medium text-ink-300 hover:text-white">Entrar</Link>
            <Link to="/crear-gimnasio"><Button size="sm">Crear mi gimnasio</Button></Link>
          </nav>
        </div>
      </header>

      <section className="relative">
        <div className="glow-brand absolute inset-0" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 pb-20 pt-14 lg:grid-cols-[1.15fr_1fr] lg:pt-20">
          <div className="animate-fade-up">
            <p className="text-sm font-semibold text-brand">Software para gimnasios y boxes de calistenia</p>
            <h1 className="mt-4 font-display text-[60px] font-bold leading-[0.86] tracking-tight text-white sm:text-[84px]">
              Tu gimnasio en orden. Tus socios, entrenando.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-300">
              Membresías, recepción y clases para tu equipo. Y para cada socio, una app con la rutina de su entrenador,
              la técnica de cada ejercicio y su progreso real.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/crear-gimnasio"><Button size="xl">Crear mi gimnasio <ArrowRight className="h-5 w-5" /></Button></Link>
              <Link to="/entrar"><Button size="xl" variant="secondary">Probar la demo</Button></Link>
            </div>
            <p className="mt-5 text-sm text-ink-500">Varias sedes en una cuenta. Roles de dueño, administrador, entrenador y socio.</p>
          </div>
          <div className="relative">
            <div className="absolute -inset-x-10 top-10 bottom-10 rounded-[60px] bg-brand/20 blur-3xl" />
            <PhoneMock />
          </div>
        </div>
      </section>

      <section className="border-y border-white/[0.05] bg-ink-900">
        <div className="no-scrollbar mx-auto flex max-w-6xl gap-4 overflow-x-auto px-5 py-8">
          {SHOWCASE.map((e) => (
            <div key={e.name} className="group w-40 shrink-0 sm:w-44">
              <ExerciseMedia exercise={e} animate="hover" className="aspect-square w-full" rounded="rounded-[18px]" />
              <p className="mt-2 text-sm font-semibold text-white">{e.name}</p>
            </div>
          ))}
        </div>
        <div className="mx-auto max-w-6xl px-5 pb-6"><MediaCredit /></div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.6fr]">
          <div>
            <h2 className="font-display text-[48px] font-bold leading-[0.92] text-white">Lo que pasa en tu gimnasio, ordenado.</h2>
            <p className="mt-4 text-ink-400">Para el dueño, la recepción y los entrenadores. Cada uno ve lo que necesita.</p>
          </div>
          <div className="grid gap-x-10 sm:grid-cols-2">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div key={title} className="border-t border-white/[0.07] py-6">
                <Icon className="h-5 w-5 text-brand" />
                <h3 className="mt-3 text-[17px] font-semibold text-white">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-400">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-20">
        <div className="hero-brand relative overflow-hidden rounded-hero">
          <div className="bg-tread absolute inset-0 opacity-50" />
          <div className="relative grid items-center gap-10 p-8 sm:p-12 lg:grid-cols-2">
            <div className="text-white">
              <h2 className="font-display text-[48px] font-bold leading-[0.92]">Una app de entreno con la marca de tu gimnasio.</h2>
              <p className="mt-4 max-w-md text-white/85">Tus socios ven su rutina, entrenan guiados ejercicio por ejercicio y miran cómo mejoran. Más constancia, más renovaciones.</p>
              <ul className="mt-6 space-y-3">
                {MEMBER.map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-center gap-3 text-white"><Icon className="h-5 w-5 shrink-0" /> {text}</li>
                ))}
              </ul>
              <p className="mt-6 flex items-center gap-2 text-sm text-white/75"><Smartphone className="h-4 w-4" /> Funciona en el navegador del celular y se instala como app.</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-[22px] bg-ink-950 p-5 text-white">
                <p className="text-xs text-ink-400">Racha del socio</p>
                <p className="num mt-2 text-[64px] leading-none">12</p>
                <p className="text-xs text-ink-400">semanas seguidas</p>
              </div>
              <div className="rounded-[22px] bg-ink-950 p-5 text-white">
                <p className="text-xs text-ink-400">Mejor marca</p>
                <p className="num mt-2 text-[64px] leading-none">80<span className="text-2xl text-ink-400"> kg</span></p>
                <p className="text-xs text-ink-400">Sentadilla con barra</p>
              </div>
              <div className="col-span-2 rounded-[22px] bg-ink-950 p-5 text-white">
                <div className="flex items-baseline justify-between"><p className="text-xs text-ink-400">Ingresos del mes</p><p className="text-xs font-semibold text-emerald-300">18% más que el mes pasado</p></div>
                <p className="num mt-2 text-[52px] leading-none">$1.920</p>
                <div className="mt-4 flex h-14 items-end gap-1.5">
                  {[30, 45, 38, 60, 52, 70, 64, 82, 75, 90, 86, 100].map((h, i) => <span key={i} className="flex-1 rounded-t-md bg-brand" style={{ height: `${h}%`, opacity: 0.35 + i * 0.055 }} />)}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-24">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.5fr] lg:items-end">
          <h2 className="font-display text-[48px] font-bold leading-[0.92] text-white">Empieza hoy en tres pasos.</h2>
          <ol className="grid gap-6 sm:grid-cols-3">
            {[['Crea tu gimnasio', 'Nombre, ciudad y listo. Te dejamos planes de ejemplo.'], ['Suma a tu gente', 'Invita a tu equipo y registra socios, o comparte tu código.'], ['Cobra y entrena', 'Vende membresías, controla la entrada y asigna rutinas.']].map(([t, d], i) => (
              <li key={t} className="border-t-2 border-brand pt-4">
                <p className="num text-[40px] leading-none text-white">{i + 1}</p>
                <p className="mt-3 font-semibold text-white">{t}</p>
                <p className="mt-1 text-sm text-ink-400">{d}</p>
              </li>
            ))}
          </ol>
        </div>
        <div className="mt-12 flex flex-wrap items-center gap-4">
          <Link to="/crear-gimnasio"><Button size="xl">Crear mi gimnasio <ArrowRight className="h-5 w-5" /></Button></Link>
          <Link to="/entrar" className="text-sm font-medium text-ink-400 hover:text-white">o prueba la demo con datos de ejemplo</Link>
        </div>
      </section>

      <footer className="border-t border-white/[0.05]">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-8 text-sm text-ink-500 sm:flex-row">
          <Logo />
          <p>© {new Date().getFullYear()} Calisthenics Pro. Todos los derechos reservados.</p>
        </div>
      </footer>
    </div>
  )
}
