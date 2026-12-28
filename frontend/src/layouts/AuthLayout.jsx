import { Link } from 'react-router-dom'
import { CheckCircle2 } from 'lucide-react'
import Logo from '../components/Logo'
import ExerciseMedia from '../components/ExerciseMedia'
import { SHOWCASE } from '../lib/showcase'

const POINTS = [
  'Socios, membresías y pagos en un solo lugar',
  'Recepción con control de acceso en segundos',
  'Rutinas de tus entrenadores en el celular de cada socio',
  'Entreno guiado, récords y progreso de peso',
]

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen bg-ink-950 lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden border-r border-white/[0.05] bg-ink-900 lg:block">
        <div className="bg-tread absolute inset-0" />
        <div className="glow-brand absolute inset-0" />
        <div className="relative flex h-full flex-col justify-between p-10">
          <Link to="/"><Logo /></Link>
          <div>
            <div className="mb-10 grid grid-cols-3 gap-3">
              {SHOWCASE.slice(0, 3).map((e, i) => (
                <div key={e.name} className={i === 1 ? '-translate-y-4' : ''}>
                  <ExerciseMedia exercise={e} className="aspect-[4/5] w-full" rounded="rounded-[20px]" />
                  <p className="mt-2 text-sm font-semibold text-white">{e.name}</p>
                  <p className="text-xs text-ink-500">{e.meta}</p>
                </div>
              ))}
            </div>
            <h2 className="max-w-md font-display text-[52px] font-bold leading-[0.92] text-white">
              El sistema para llevar tu gimnasio y sus entrenos.
            </h2>
            <ul className="mt-6 space-y-3">
              {POINTS.map((p) => (
                <li key={p} className="flex items-center gap-3 text-ink-300">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-brand" /> {p}
                </li>
              ))}
            </ul>
          </div>
          <p className="text-xs text-ink-500">© {new Date().getFullYear()} Calisthenics Pro</p>
        </div>
      </div>
      <div className="flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-md animate-fade-up">
          <Link to="/" className="mb-8 inline-block lg:hidden"><Logo /></Link>
          <h1 className="font-display text-[40px] font-bold leading-[0.95] text-white">{title}</h1>
          {subtitle && <p className="mt-2 text-ink-400">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-center text-sm text-ink-400">{footer}</div>}
        </div>
      </div>
    </div>
  )
}
