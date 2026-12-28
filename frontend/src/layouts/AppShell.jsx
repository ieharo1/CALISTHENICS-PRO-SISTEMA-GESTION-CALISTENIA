import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3, BookOpen, CalendarDays, ChevronDown, CreditCard, Dumbbell, Home, LayoutDashboard, ListChecks,
  LogOut, Menu, Plus, ScanLine, Scale, Settings, User, Users, UsersRound, X,
} from 'lucide-react'
import api from '../lib/api'
import { cx, hexToRgb, ROLE_LABEL } from '../lib/format'
import { homePathFor, useMembership, useRole, useSession } from '../store/session'
import { Avatar } from '../components/ui'
import Logo from '../components/Logo'

const STAFF_NAV = [
  { section: 'Gimnasio' },
  { to: '/panel', label: 'Panel', icon: LayoutDashboard },
  { to: '/recepcion', label: 'Recepción', icon: ScanLine },
  { to: '/socios', label: 'Socios', icon: Users },
  { to: '/membresias', label: 'Membresías y pagos', icon: CreditCard, manager: true },
  { to: '/clases', label: 'Clases', icon: CalendarDays },
  { section: 'Entrenamiento' },
  { to: '/rutinas', label: 'Rutinas', icon: ListChecks },
  { to: '/ejercicios', label: 'Ejercicios', icon: BookOpen },
  { section: 'Administración', manager: true },
  { to: '/equipo', label: 'Equipo', icon: UsersRound, manager: true },
  { to: '/ajustes', label: 'Ajustes', icon: Settings, manager: true },
]

const MEMBER_NAV = [
  { to: '/inicio', label: 'Inicio', icon: Home },
  { to: '/estadisticas', label: 'Estadísticas', icon: BarChart3 },
  { to: '/historial', label: 'Historial', icon: Dumbbell },
  { to: '/peso', label: 'Peso y medidas', icon: Scale },
  { to: '/mis-rutinas', label: 'Mis rutinas', icon: ListChecks },
  { to: '/mis-clases', label: 'Clases', icon: CalendarDays },
  { to: '/ejercicios', label: 'Ejercicios', icon: BookOpen },
  { to: '/mi-membresia', label: 'Mi membresía', icon: CreditCard },
]

const MOBILE_MEMBER = [
  { to: '/inicio', label: 'Inicio', icon: Home },
  { to: '/mis-clases', label: 'Clases', icon: CalendarDays },
  { to: '/entrenar', label: 'Entrenar', icon: Dumbbell, center: true },
  { to: '/estadisticas', label: 'Progreso', icon: BarChart3 },
  { to: '/perfil', label: 'Perfil', icon: User },
]

function useBrandColor(color) {
  useEffect(() => {
    document.documentElement.style.setProperty('--brand', hexToRgb(color))
  }, [color])
}

function NavItem({ item, onClick }) {
  const Icon = item.icon
  return (
    <NavLink
      to={item.to}
      onClick={onClick}
      className={({ isActive }) =>
        cx(
          'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
          isActive ? 'bg-brand/15 text-white' : 'text-ink-400 hover:bg-ink-800/70 hover:text-white',
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon className={cx('h-[18px] w-[18px]', isActive ? 'text-brand' : 'text-ink-500 group-hover:text-ink-300')} />
          {item.label}
        </>
      )}
    </NavLink>
  )
}

function GymSwitcher() {
  const memberships = useSession((s) => s.memberships)
  const switchGym = useSession((s) => s.switchGym)
  const current = useMembership()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  if (!current) return null
  return (
    <div className="relative">
      <button
        onClick={() => memberships.length > 1 && setOpen((v) => !v)}
        className="flex w-full items-center gap-3 rounded-xl border border-ink-800 bg-ink-850 px-3 py-2.5 text-left transition hover:border-ink-700"
      >
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-sm font-bold text-white" style={{ background: current.gym.brand_color }}>
          {current.gym.name.slice(0, 1)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-white">{current.gym.name}</span>
          <span className="block text-xs text-ink-400">{ROLE_LABEL[current.role]}</span>
        </span>
        {memberships.length > 1 && <ChevronDown className="h-4 w-4 text-ink-500" />}
      </button>
      {open && (
        <div className="absolute left-0 right-0 top-full z-30 mt-2 rounded-xl border border-ink-700 bg-ink-900 p-1 shadow-2xl">
          {memberships.map((m) => (
            <button
              key={m.gym.id}
              onClick={() => {
                switchGym(m.gym.id)
                setOpen(false)
                navigate(homePathFor(m.role))
              }}
              className={cx('flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-ink-800', m.gym.id === current.gym.id && 'text-brand')}
            >
              <span className="h-2 w-2 rounded-full" style={{ background: m.gym.brand_color }} />
              <span className="flex-1 truncate">{m.gym.name}</span>
              <span className="text-xs text-ink-500">{ROLE_LABEL[m.role]}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function Sidebar({ onNavigate }) {
  const { isStaff, isManager } = useRole()
  const user = useSession((s) => s.user)
  const logout = useSession((s) => s.logout)
  const refresh = useSession((s) => s.refresh)
  const navigate = useNavigate()
  const items = isStaff ? STAFF_NAV.filter((i) => !i.manager || isManager) : MEMBER_NAV

  const onLogout = async () => {
    try {
      await api.post('/auth/logout/', { refresh })
    } catch {
      /* la sesión se cierra igual */
    }
    logout()
    navigate('/entrar')
  }

  return (
    <div className="flex h-full flex-col gap-5 p-4">
      <Logo className="px-1 pt-1" sub="Software para gimnasios" />
      <GymSwitcher />
      {!isStaff && (
        <NavLink to="/entrenar" onClick={onNavigate} className="flex items-center justify-center gap-2 rounded-xl bg-brand py-2.5 text-sm font-semibold text-white shadow-glow transition hover:brightness-110">
          <Plus className="h-4 w-4" /> Empezar entreno
        </NavLink>
      )}
      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto">
        {items.map((item, i) =>
          item.section ? (
            <p key={i} className="mt-3 px-3 pb-1 text-[11px] font-semibold uppercase tracking-[.14em] text-ink-500 first:mt-0">
              {item.section}
            </p>
          ) : (
            <NavItem key={item.to} item={item} onClick={onNavigate} />
          ),
        )}
      </nav>
      <div className="flex items-center gap-3 rounded-xl border border-ink-800 bg-ink-850 p-2.5">
        <NavLink to="/perfil" onClick={onNavigate} className="flex min-w-0 flex-1 items-center gap-3">
          <Avatar name={user?.full_name} initials={user?.initials} size="sm" />
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium text-white">{user?.full_name}</span>
            <span className="block truncate text-xs text-ink-500">{user?.email}</span>
          </span>
        </NavLink>
        <button onClick={onLogout} aria-label="Cerrar sesión" title="Cerrar sesión" className="rounded-lg p-2 text-ink-500 hover:bg-ink-800 hover:text-white">
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

export default function AppShell() {
  const membership = useMembership()
  const { isStaff } = useRole()
  const [drawer, setDrawer] = useState(false)
  const location = useLocation()
  useBrandColor(membership?.gym.brand_color)
  useEffect(() => setDrawer(false), [location.pathname])

  return (
    <div className="min-h-screen bg-ink-950">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] border-r border-ink-800 bg-ink-900/60 backdrop-blur lg:block">
        <Sidebar />
      </aside>

      {/* barra superior en móvil */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-ink-800 bg-ink-950/85 px-4 py-3 backdrop-blur lg:hidden">
        <Logo />
        <button onClick={() => setDrawer(true)} aria-label="Abrir menú" className="rounded-xl p-2 text-ink-300 hover:bg-ink-800">
          <Menu className="h-5 w-5" />
        </button>
      </header>
      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/70" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 left-0 w-[284px] border-r border-ink-800 bg-ink-900">
            <button onClick={() => setDrawer(false)} aria-label="Cerrar menú" className="absolute right-3 top-4 rounded-lg p-2 text-ink-400">
              <X className="h-5 w-5" />
            </button>
            <Sidebar onNavigate={() => setDrawer(false)} />
          </div>
        </div>
      )}

      <main className={cx('lg:pl-[264px]', !isStaff && 'pb-24 lg:pb-0')}>
        <div className="glow-brand pointer-events-none fixed inset-x-0 top-0 h-80 lg:left-[264px]" />
        <div className="relative mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </div>
      </main>

      {!isStaff && (
        <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-ink-800 bg-ink-950/95 px-2 pt-2 backdrop-blur lg:hidden">
          <div className="mx-auto flex max-w-md items-end justify-between">
            {MOBILE_MEMBER.map((item) => {
              const Icon = item.icon
              if (item.center)
                return (
                  <NavLink key={item.to} to={item.to} className="-mt-7 flex flex-col items-center gap-1 text-[11px] font-medium text-ink-300">
                    <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand text-white shadow-glow">
                      <Icon className="h-6 w-6" />
                    </span>
                    {item.label}
                  </NavLink>
                )
              return (
                <NavLink key={item.to} to={item.to} className={({ isActive }) => cx('flex w-16 flex-col items-center gap-1 py-1 text-[11px] font-medium', isActive ? 'text-brand' : 'text-ink-500')}>
                  <Icon className="h-5 w-5" />
                  {item.label}
                </NavLink>
              )
            })}
          </div>
        </nav>
      )}
    </div>
  )
}
