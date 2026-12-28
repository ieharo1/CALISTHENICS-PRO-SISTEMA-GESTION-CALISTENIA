import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  HeartPulse, Magnet, Medal, Search, Trophy,
  Apple, BadgeCheck, BarChart3, Bell, BookOpen, CalendarDays, ChevronDown, CreditCard, Crown, Dumbbell, FileBarChart, FileText, Handshake, History as HistoryIcon, Home, LayoutDashboard, ListChecks, LogOut, MapPin, Megaphone, Menu, Plus, QrCode, Receipt, Scale, ScanLine, Settings, ShoppingBag, User, Users, UsersRound, X,
} from 'lucide-react'
import api from '../lib/api'
import { cx, hexToRgb, ROLE_LABEL, timeAgo } from '../lib/format'
import { homePathFor, useBranch, useCan, useMembership, useRole, useSession } from '../store/session'
import { useApi } from '../lib/useApi'
import { Avatar } from '../components/ui'
import Logo from '../components/Logo'
import CommandPalette from '../components/CommandPalette'

const STAFF_NAV = [
  { section: 'Gimnasio' },
  { to: '/panel', label: 'Panel', icon: LayoutDashboard, perm: ['reports.view'] },
  { to: '/recepcion', label: 'Recepción', icon: ScanLine, perm: ['checkin.desk'] },
  { to: '/socios', label: 'Socios', icon: Users, perm: ['members.view'] },
  { to: '/membresias', label: 'Membresías y pagos', icon: CreditCard, perm: ['payments.view', 'plans.manage', 'memberships.sell'] },
  { to: '/clases', label: 'Clases', icon: CalendarDays },
  { section: 'Negocio' },
  { to: '/prospectos', label: 'Prospectos', icon: Magnet, perm: ['leads.manage'] },
  { to: '/retencion', label: 'Retención', icon: HeartPulse, perm: ['leads.manage'] },
  { to: '/tienda', label: 'Tienda', icon: ShoppingBag, perm: ['store.sell', 'store.manage'] },
  { to: '/facturacion', label: 'Facturación', icon: FileText, perm: ['invoices.manage'] },
  { to: '/personal', label: 'Personal', icon: BadgeCheck, perm: ['staff.manage', 'staff.attendance'] },
  { section: 'Entrenamiento' },
  { to: '/rutinas', label: 'Rutinas', icon: ListChecks },
  { to: '/ejercicios', label: 'Ejercicios', icon: BookOpen },
  { to: '/ranking', label: 'Ranking de socios', icon: Trophy },
  { section: 'Administración' },
  { to: '/reportes', label: 'Reportes', icon: FileBarChart, perm: ['reports.view'] },
  { to: '/equipo', label: 'Equipo', icon: UsersRound, perm: ['team.manage'] },
  { to: '/comunidad', label: 'Comunidad', icon: Megaphone, perm: ['news.manage', 'reports.view'] },
  { to: '/historial-cambios', label: 'Historial de cambios', icon: HistoryIcon, perm: ['audit.view'] },
  { to: '/ajustes', label: 'Ajustes', icon: Settings, perm: ['settings.manage', 'branches.manage'] },
]

const MEMBER_NAV = [
  { to: '/inicio', label: 'Inicio', icon: Home },
  { to: '/novedades', label: 'Novedades', icon: Megaphone },
  { to: '/estadisticas', label: 'Estadísticas', icon: BarChart3 },
  { to: '/logros', label: 'Logros', icon: Medal },
  { to: '/ranking', label: 'Ranking', icon: Trophy },
  { to: '/historial', label: 'Historial', icon: Dumbbell },
  { to: '/mi-pase', label: 'Mi pase de entrada', icon: QrCode },
  { to: '/peso', label: 'Peso, medidas e IMC', icon: Scale },
  { to: '/nutricion', label: 'Nutrición', icon: Apple },
  { to: '/mis-rutinas', label: 'Mis rutinas', icon: ListChecks },
  { to: '/mis-clases', label: 'Clases', icon: CalendarDays },
  { to: '/ejercicios', label: 'Ejercicios', icon: BookOpen },
  { to: '/mi-membresia', label: 'Mi membresía', icon: CreditCard },
  { to: '/catalogo', label: 'Tienda', icon: ShoppingBag },
  { to: '/mis-compras', label: 'Mis compras', icon: Receipt },
  { to: '/vip', label: 'Club VIP', icon: Crown },
  { to: '/auspiciantes', label: 'Auspiciantes', icon: Handshake },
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
          'group relative flex items-center gap-3 rounded-xl px-3 py-2 text-[14px] font-medium transition',
          isActive ? 'bg-white/[0.06] text-white' : 'text-ink-400 hover:bg-white/[0.035] hover:text-white',
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && <span className="absolute -left-4 top-2 bottom-2 w-1 rounded-r-full bg-brand" />}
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
        className="flex w-full items-center gap-3 rounded-xl bg-white/[0.04] px-3 py-2.5 text-left ring-1 ring-white/[0.06] transition hover:bg-white/[0.07]"
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] font-display text-lg font-bold text-white" style={{ background: current.gym.brand_color }}>
          {current.gym.name.slice(0, 1)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-white">{current.gym.name}</span>
          <span className="block text-xs text-ink-400">{ROLE_LABEL[current.role]}</span>
        </span>
        {memberships.length > 1 && <ChevronDown className="h-4 w-4 text-ink-500" />}
      </button>
      {open && (
        <div className="absolute left-0 right-0 top-full z-30 mt-2 rounded-xl border border-white/[0.08] bg-ink-850 p-1 shadow-2xl">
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

function BranchSwitcher() {
  const { branch, branches, multi } = useBranch()
  const switchBranch = useSession((s) => s.switchBranch)
  const [open, setOpen] = useState(false)
  if (!branches.length) return null
  if (!multi) {
    return (
      <p className="-mt-2 flex items-center gap-2 px-1 text-xs text-ink-400"><MapPin className="h-3.5 w-3.5" />{branches[0].name}</p>
    )
  }
  return (
    <div className="relative -mt-2">
      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm ring-1 ring-white/[0.06] transition hover:bg-white/[0.04]">
        <MapPin className="h-4 w-4 shrink-0" style={{ color: branch?.color || 'rgb(var(--brand))' }} />
        <span className="flex-1 truncate font-medium text-ink-100">{branch ? branch.name : 'Todas las sedes'}</span>
        <ChevronDown className="h-4 w-4 text-ink-500" />
      </button>
      {open && (
        <div className="absolute left-0 right-0 top-full z-30 mt-2 rounded-xl border border-white/[0.08] bg-ink-850 p-1 shadow-2xl">
          {[{ id: null, name: 'Todas las sedes' }, ...branches].map((b) => (
            <button key={b.id ?? 'all'} onClick={() => { switchBranch(b.id); setOpen(false) }}
              className={cx('flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-white/[0.06]', (branch?.id ?? null) === b.id ? 'text-white' : 'text-ink-300')}>
              <span className="h-2 w-2 rounded-full" style={{ background: b.color || '#98A2B5' }} />
              <span className="flex-1 truncate">{b.name}</span>
              {b.is_main && <span className="text-[11px] text-ink-500">Principal</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

const TONE_DOT = { amber: 'bg-amber-400', red: 'bg-red-400', green: 'bg-emerald-400', blue: 'bg-sky-400', brand: 'bg-brand' }

function AlertsBell({ className, up = false }) {
  const { data } = useApi('/gym/alerts/')
  const { data: notes, reload } = useApi('/notifications/', { page_size: 8 })
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState('notes')
  const navigate = useNavigate()
  const alerts = data?.count || 0
  const unread = notes?.unread || 0
  const count = alerts + unread
  const go = async (n) => {
    setOpen(false)
    if (!n.read_at) { await api.post(`/notifications/${n.id}/read/`).catch(() => {}); reload() }
    if (n.link) navigate(n.link)
  }
  const readAll = async () => { await api.post('/notifications/read_all/').catch(() => {}); reload() }
  return (
    <div className={cx('relative', className)}>
      <button onClick={() => { setOpen((v) => !v); if (!open) reload() }} aria-label={`Notificaciones: ${count}`} className="relative grid h-10 w-10 place-items-center rounded-xl text-ink-300 ring-1 ring-white/[0.06] hover:bg-white/[0.05] hover:text-white">
        <Bell className="h-[18px] w-[18px]" />
        {count > 0 && <span className="num absolute -right-1 -top-1 grid h-5 min-w-[20px] place-items-center rounded-full bg-brand px-1 text-xs text-white">{count > 99 ? '99+' : count}</span>}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className={cx('absolute z-40 w-[340px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-white/[0.08] bg-ink-850 shadow-2xl', up ? 'bottom-full left-0 mb-2' : 'right-0 top-full mt-2')}>
            <div className="flex items-center gap-1 border-b border-white/[0.06] p-2">
              {[['notes', 'Notificaciones', unread], ['alerts', 'Avisos de hoy', alerts]].map(([k, label, n]) => (
                <button key={k} onClick={() => setTab(k)} className={cx('flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold', tab === k ? 'bg-white/[0.08] text-white' : 'text-ink-400 hover:text-white')}>
                  {label}{n > 0 && <span className="num rounded-full bg-brand/20 px-1.5 text-xs text-brand">{n}</span>}
                </button>
              ))}
            </div>
            {tab === 'notes' ? (
              notes?.results?.length ? (
                <>
                  <ul className="max-h-[55vh] overflow-y-auto p-1">
                    {notes.results.map((n) => (
                      <li key={n.id}>
                        <button onClick={() => go(n)} className="flex w-full gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-white/[0.05]">
                          <span className={cx('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.read_at ? 'bg-transparent' : 'bg-brand')} />
                          <span className="min-w-0">
                            <span className={cx('block text-sm', n.read_at ? 'text-ink-300' : 'font-semibold text-white')}>{n.title}</span>
                            {n.body && <span className="line-clamp-2 block text-xs text-ink-400">{n.body}</span>}
                            <span className="text-[11px] text-ink-500">{n.kind_display} · {timeAgo(n.created_at)}</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  <div className="flex justify-between border-t border-white/[0.06] px-4 py-2.5 text-xs font-semibold">
                    <button className="text-ink-400 hover:text-white" onClick={readAll}>Marcar todo como leído</button>
                    <button className="text-brand" onClick={() => { setOpen(false); navigate('/notificaciones') }}>Ver todas</button>
                  </div>
                </>
              ) : <p className="px-4 py-6 text-sm text-ink-400">No tienes notificaciones.</p>
            ) : alerts ? (
              <ul className="max-h-[60vh] overflow-y-auto p-1">
                {data.results.map((a, i) => (
                  <li key={i}>
                    <button onClick={() => { setOpen(false); a.link && navigate(a.link) }} className="flex w-full gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-white/[0.05]">
                      <span className={cx('mt-1.5 h-2 w-2 shrink-0 rounded-full', TONE_DOT[a.tone] || 'bg-ink-400')} />
                      <span><span className="block text-sm font-semibold text-white">{a.title}</span><span className="block text-xs text-ink-400">{a.text}</span></span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p className="px-4 py-6 text-sm text-ink-400">Nada pendiente por ahora.</p>}
          </div>
        </>
      )}
    </div>
  )
}

function SearchButton({ onClick }) {
  const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
  return (
    <button onClick={onClick} className="flex items-center gap-2.5 rounded-xl bg-white/[0.04] px-3 py-2.5 text-left text-sm text-ink-500 ring-1 ring-white/[0.06] transition hover:bg-white/[0.07] hover:text-ink-300">
      <Search className="h-4 w-4" />
      <span className="flex-1">Buscar…</span>
      <kbd className="rounded-md border border-white/10 px-1.5 text-[11px]">{mac ? '⌘' : 'Ctrl'} K</kbd>
    </button>
  )
}

export function useNavPages() {
  const { isStaff } = useRole()
  const can = useCan()
  return (isStaff ? STAFF_NAV : MEMBER_NAV).filter((i) => !i.section && (!i.perm || i.perm.some((k) => can(k))))
}

function Sidebar({ onNavigate, onSearch }) {
  const { isStaff } = useRole()
  const user = useSession((s) => s.user)
  const logout = useSession((s) => s.logout)
  const refresh = useSession((s) => s.refresh)
  const navigate = useNavigate()
  const can = useCan()
  const allowed = STAFF_NAV.filter((i) => i.section || !i.perm || i.perm.some((k) => can(k)))
  // quita los títulos de sección que se quedaron sin enlaces
  const staffItems = allowed.filter((i, idx) => !i.section || (allowed[idx + 1] && !allowed[idx + 1].section))
  const items = isStaff ? staffItems : MEMBER_NAV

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
    <div className="flex h-full flex-col gap-4 p-4">
      <Logo className="px-1 pt-1" sub="Software para gimnasios" />
      <GymSwitcher />
      {isStaff && <BranchSwitcher />}
      <SearchButton onClick={() => { onNavigate?.(); onSearch() }} />
      {!isStaff && (
        <NavLink to="/entrenar" onClick={onNavigate} className="flex items-center justify-center gap-2 rounded-xl bg-brand py-3 text-sm font-bold text-white shadow-glow transition hover:brightness-110">
          <Plus className="h-4 w-4" strokeWidth={2.5} /> Empezar entreno
        </NavLink>
      )}
      <nav className="thin-scroll -mx-1 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-1 pb-2">
        {items.map((item, i) =>
          item.section ? (
            <p key={i} className="mt-3 px-3 pb-1 text-xs font-medium text-ink-500 first:mt-0">
              {item.section}
            </p>
          ) : (
            <NavItem key={item.to} item={item} onClick={onNavigate} />
          ),
        )}
      </nav>
      <div className="flex items-center gap-3 border-t border-white/[0.06] px-1 pt-4">
        <NavLink to="/perfil" onClick={onNavigate} className="flex min-w-0 flex-1 items-center gap-3">
          <Avatar name={user?.full_name} initials={user?.initials} size="sm" />
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium text-white">{user?.full_name}</span>
            <span className="block truncate text-xs text-ink-500">{user?.email}</span>
          </span>
        </NavLink>
        <AlertsBell up className="hidden lg:block" />
        <button onClick={onLogout} aria-label="Cerrar sesión" title="Cerrar sesión" className="rounded-lg p-2 text-ink-500 hover:bg-white/[0.06] hover:text-white">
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
  const [searching, setSearching] = useState(false)
  const pages = useNavPages()
  const location = useLocation()
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearching((v) => !v) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  useBrandColor(membership?.gym.brand_color)
  useEffect(() => setDrawer(false), [location.pathname])
  const setMemberships = useSession((s) => s.setMemberships)
  useEffect(() => {
    // trae permisos y sedes al día por si el dueño los cambió
    api.get('/auth/me/').then(({ data }) => data.memberships && setMemberships(data.memberships)).catch(() => {})
  }, [])

  return (
    <div className="min-h-screen bg-ink-950">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] border-r border-white/[0.05] bg-ink-900 lg:block">
        <Sidebar onSearch={() => setSearching(true)} />
      </aside>

      {/* barra superior en móvil */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-white/[0.05] bg-ink-950/85 px-4 py-2.5 backdrop-blur-md lg:hidden">
        <Logo />
        <div className="flex items-center gap-2">
          <button onClick={() => setSearching(true)} aria-label="Buscar" className="rounded-xl p-2 text-ink-300 hover:bg-white/[0.06]"><Search className="h-5 w-5" /></button>
          <AlertsBell />
          <button onClick={() => setDrawer(true)} aria-label="Abrir menú" className="rounded-xl p-2 text-ink-300 hover:bg-white/[0.06]">
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </header>
      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/70" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 left-0 w-[284px] border-r border-white/[0.06] bg-ink-900">
            <button onClick={() => setDrawer(false)} aria-label="Cerrar menú" className="absolute right-3 top-4 rounded-lg p-2 text-ink-400">
              <X className="h-5 w-5" />
            </button>
            <Sidebar onNavigate={() => setDrawer(false)} onSearch={() => setSearching(true)} />
          </div>
        </div>
      )}

      <CommandPalette open={searching} onClose={() => setSearching(false)} pages={pages} />
      <main className={cx('lg:pl-[264px]', !isStaff && 'pb-28 lg:pb-0')}>
        <div className="glow-brand pointer-events-none fixed inset-x-0 top-0 h-80 lg:left-[264px]" />
        <div className="relative mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </div>
      </main>

      {!isStaff && (
        <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 px-3 lg:hidden">
          <div className="mx-auto flex max-w-md items-center justify-between rounded-[22px] border border-white/[0.08] bg-ink-850/90 px-2 py-1.5 shadow-[0_18px_40px_-12px_rgba(0,0,0,.8)] backdrop-blur-xl">
            {MOBILE_MEMBER.map((item) => {
              const Icon = item.icon
              if (item.center)
                return (
                  <NavLink key={item.to} to={item.to} aria-label={item.label} className="grid h-12 w-14 place-items-center rounded-2xl bg-brand text-white shadow-glow">
                    <Icon className="h-6 w-6" />
                  </NavLink>
                )
              return (
                <NavLink key={item.to} to={item.to} className={({ isActive }) => cx('flex w-16 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition', isActive ? 'text-white' : 'text-ink-500')}>
                  {({ isActive }) => (
                    <>
                      <Icon className={cx('h-[22px] w-[22px]', isActive && 'text-brand')} strokeWidth={isActive ? 2.4 : 2} />
                      {item.label}
                    </>
                  )}
                </NavLink>
              )
            })}
          </div>
        </nav>
      )}
    </div>
  )
}
