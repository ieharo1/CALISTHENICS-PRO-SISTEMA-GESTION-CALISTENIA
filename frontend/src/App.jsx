import { lazy, Suspense } from 'react'
import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { homePathFor, useCan, useMembership, useRole, useSession } from './store/session'
import AppShell from './layouts/AppShell'
import { PageLoader } from './components/ui'

const Landing = lazy(() => import('./pages/public/Landing'))
const Login = lazy(() => import('./pages/public/Login'))
const RegisterGym = lazy(() => import('./pages/public/RegisterGym'))
const JoinGym = lazy(() => import('./pages/public/JoinGym'))
const AcceptInvite = lazy(() => import('./pages/public/AcceptInvite'))

const Dashboard = lazy(() => import('./pages/staff/Dashboard'))
const Members = lazy(() => import('./pages/staff/Members'))
const MemberDetail = lazy(() => import('./pages/staff/MemberDetail'))
const FrontDesk = lazy(() => import('./pages/staff/FrontDesk'))
const Billing = lazy(() => import('./pages/staff/Billing'))
const Classes = lazy(() => import('./pages/staff/Classes'))
const Routines = lazy(() => import('./pages/staff/Routines'))
const RoutineEditor = lazy(() => import('./pages/staff/RoutineEditor'))
const Team = lazy(() => import('./pages/staff/Team'))
const GymSettings = lazy(() => import('./pages/staff/GymSettings'))
const Reports = lazy(() => import('./pages/staff/Reports'))
const AuditLog = lazy(() => import('./pages/staff/AuditLog'))
const Store = lazy(() => import('./pages/staff/Store'))
const Invoicing = lazy(() => import('./pages/staff/Invoicing'))
const Staff = lazy(() => import('./pages/staff/Staff'))
const Community = lazy(() => import('./pages/staff/Community'))
const Leads = lazy(() => import('./pages/staff/Leads'))
const Retention = lazy(() => import('./pages/staff/Retention'))
const Kiosk = lazy(() => import('./pages/staff/Kiosk'))
const Achievements = lazy(() => import('./pages/member/Achievements'))
const Ranking = lazy(() => import('./pages/shared/Ranking'))
const Setup = lazy(() => import('./pages/staff/Setup'))
const TrialSignup = lazy(() => import('./pages/public/TrialSignup'))

const Home = lazy(() => import('./pages/member/Home'))
const Workout = lazy(() => import('./pages/member/Workout'))
const History = lazy(() => import('./pages/member/History'))
const Stats = lazy(() => import('./pages/member/Stats'))
const Body = lazy(() => import('./pages/member/Body'))
const MyClasses = lazy(() => import('./pages/member/MyClasses'))
const MyMembership = lazy(() => import('./pages/member/MyMembership'))
const MyRoutines = lazy(() => import('./pages/member/MyRoutines'))
const StartWorkout = lazy(() => import('./pages/member/StartWorkout'))
const Nutrition = lazy(() => import('./pages/member/Nutrition'))
const MyPass = lazy(() => import('./pages/member/MyPass'))
const Shop = lazy(() => import('./pages/member/Shop'))
const MyOrders = lazy(() => import('./pages/member/MyOrders'))
const Vip = lazy(() => import('./pages/member/Vip'))
const Ride = lazy(() => import('./pages/shared/Ride'))
const Notifications = lazy(() => import('./pages/shared/Notifications'))
const News = lazy(() => import('./pages/member/News'))
const Sponsors = lazy(() => import('./pages/member/Sponsors'))

const Exercises = lazy(() => import('./pages/shared/Exercises'))
const RoutineView = lazy(() => import('./pages/shared/RoutineView'))
const Profile = lazy(() => import('./pages/shared/Profile'))

function RequireAuth() {
  const access = useSession((s) => s.access)
  const membership = useMembership()
  if (!access) return <Navigate to="/entrar" replace />
  if (!membership) return <Navigate to="/entrar?sin-gimnasio=1" replace />
  return <Outlet />
}

function RequireStaff() {
  const { isStaff, role } = useRole()
  return isStaff ? <Outlet /> : <Navigate to={homePathFor(role)} replace />
}

/** Pide al menos uno de los permisos; si no, muestra un aviso en lugar de una pantalla rota. */
function RequirePerm({ any }) {
  const can = useCan()
  if (any.some((k) => can(k))) return <Outlet />
  return <NoAccess />
}

function NoAccess() {
  return (
    <div className="bg-tread mx-auto mt-10 max-w-lg rounded-hero px-6 py-14 text-center ring-1 ring-white/[0.06]">
      <p className="font-display text-4xl font-bold text-white">Esta sección no está en tu rol</p>
      <p className="mt-2 text-ink-400">Si la necesitas, pídele al dueño del gimnasio que te dé el permiso en Ajustes.</p>
    </div>
  )
}

function PublicOnly({ children }) {
  const access = useSession((s) => s.access)
  const { role } = useRole()
  return access && role ? <Navigate to={homePathFor(role)} replace /> : children
}

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/" element={<PublicOnly><Landing /></PublicOnly>} />
        <Route path="/entrar" element={<PublicOnly><Login /></PublicOnly>} />
        <Route path="/crear-gimnasio" element={<PublicOnly><RegisterGym /></PublicOnly>} />
        <Route path="/unirme" element={<PublicOnly><JoinGym /></PublicOnly>} />
        <Route path="/invitacion/:token" element={<AcceptInvite />} />
        <Route path="/prueba/:slug" element={<TrialSignup />} />

        <Route element={<RequireAuth />}>
          <Route path="/entrenar/:id" element={<Workout />} />
          <Route element={<RequireStaff />}>
            <Route element={<RequirePerm any={['checkin.desk']} />}>
              <Route path="/kiosko" element={<Kiosk />} />
            </Route>
          </Route>
          <Route element={<AppShell />}>
            <Route path="/inicio" element={<Home />} />
            <Route path="/entrenar" element={<StartWorkout />} />
            <Route path="/historial" element={<History />} />
            <Route path="/estadisticas" element={<Stats />} />
            <Route path="/peso" element={<Body />} />
            <Route path="/mis-clases" element={<MyClasses />} />
            <Route path="/mi-membresia" element={<MyMembership />} />
            <Route path="/mis-rutinas" element={<MyRoutines />} />
            <Route path="/ejercicios" element={<Exercises />} />
            <Route path="/rutinas/:id" element={<RoutineView />} />
            <Route path="/perfil" element={<Profile />} />
            <Route path="/nutricion" element={<Nutrition />} />
            <Route path="/mi-pase" element={<MyPass />} />
            <Route path="/catalogo" element={<Shop />} />
            <Route path="/mis-compras" element={<MyOrders />} />
            <Route path="/vip" element={<Vip />} />
            <Route path="/facturas/:id" element={<Ride />} />
            <Route path="/notificaciones" element={<Notifications />} />
            <Route path="/novedades" element={<News />} />
            <Route path="/auspiciantes" element={<Sponsors />} />
            <Route path="/logros" element={<Achievements />} />
            <Route path="/ranking" element={<Ranking />} />

            <Route element={<RequireStaff />}>
              <Route element={<RequirePerm any={['reports.view']} />}>
                <Route path="/panel" element={<Dashboard />} />
                <Route path="/reportes" element={<Reports />} />
              </Route>
              <Route element={<RequirePerm any={['members.view']} />}>
                <Route path="/socios" element={<Members />} />
                <Route path="/socios/:id" element={<MemberDetail />} />
              </Route>
              <Route element={<RequirePerm any={['store.sell', 'store.manage']} />}>
                <Route path="/tienda" element={<Store />} />
                <Route path="/tienda/ventas" element={<Store />} />
                <Route path="/tienda/inventario" element={<Store />} />
              </Route>
              <Route element={<RequirePerm any={['leads.manage']} />}>
                <Route path="/prospectos" element={<Leads />} />
                <Route path="/retencion" element={<Retention />} />
              </Route>
              <Route element={<RequirePerm any={['invoices.manage']} />}>
                <Route path="/facturacion" element={<Invoicing />} />
              </Route>
              <Route element={<RequirePerm any={['news.manage', 'reports.view']} />}>
                <Route path="/comunidad" element={<Community />} />
              </Route>
              <Route element={<RequirePerm any={['staff.manage', 'staff.attendance']} />}>
                <Route path="/personal" element={<Staff />} />
              </Route>
              <Route element={<RequirePerm any={['checkin.desk']} />}>
                <Route path="/recepcion" element={<FrontDesk />} />
              </Route>
              <Route element={<RequirePerm any={['payments.view', 'plans.manage', 'memberships.sell']} />}>
                <Route path="/membresias" element={<Billing />} />
              </Route>
              <Route path="/clases" element={<Classes />} />
              <Route path="/rutinas" element={<Routines />} />
              <Route element={<RequirePerm any={['routines.manage']} />}>
                <Route path="/rutinas/nueva" element={<RoutineEditor />} />
                <Route path="/rutinas/:id/editar" element={<RoutineEditor />} />
              </Route>
              <Route element={<RequirePerm any={['team.manage']} />}>
                <Route path="/equipo" element={<Team />} />
              </Route>
              <Route element={<RequirePerm any={['settings.manage']} />}>
                <Route path="/primeros-pasos" element={<Setup />} />
              </Route>
              <Route element={<RequirePerm any={['settings.manage', 'branches.manage']} />}>
                <Route path="/ajustes" element={<GymSettings />} />
              </Route>
              <Route element={<RequirePerm any={['audit.view']} />}>
                <Route path="/historial-cambios" element={<AuditLog />} />
              </Route>
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}
