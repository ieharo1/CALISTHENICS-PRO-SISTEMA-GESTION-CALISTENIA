import { lazy, Suspense } from 'react'
import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { homePathFor, useMembership, useRole, useSession } from './store/session'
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

const Home = lazy(() => import('./pages/member/Home'))
const Workout = lazy(() => import('./pages/member/Workout'))
const History = lazy(() => import('./pages/member/History'))
const Stats = lazy(() => import('./pages/member/Stats'))
const Body = lazy(() => import('./pages/member/Body'))
const MyClasses = lazy(() => import('./pages/member/MyClasses'))
const MyMembership = lazy(() => import('./pages/member/MyMembership'))
const MyRoutines = lazy(() => import('./pages/member/MyRoutines'))
const StartWorkout = lazy(() => import('./pages/member/StartWorkout'))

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

        <Route element={<RequireAuth />}>
          <Route path="/entrenar/:id" element={<Workout />} />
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

            <Route element={<RequireStaff />}>
              <Route path="/panel" element={<Dashboard />} />
              <Route path="/socios" element={<Members />} />
              <Route path="/socios/:id" element={<MemberDetail />} />
              <Route path="/recepcion" element={<FrontDesk />} />
              <Route path="/membresias" element={<Billing />} />
              <Route path="/clases" element={<Classes />} />
              <Route path="/rutinas" element={<Routines />} />
              <Route path="/rutinas/nueva" element={<RoutineEditor />} />
              <Route path="/rutinas/:id/editar" element={<RoutineEditor />} />
              <Route path="/equipo" element={<Team />} />
              <Route path="/ajustes" element={<GymSettings />} />
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}
