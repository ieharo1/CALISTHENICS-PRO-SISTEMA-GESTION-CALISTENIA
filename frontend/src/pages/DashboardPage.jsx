import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { workoutsApi, routinesApi } from '../api/services'
import { useAuthStore } from '../store/authStore'
import { 
  Activity, 
  ListTodo, 
  TrendingUp, 
  Calendar,
  Plus,
  Clock,
  Flame,
  Target
} from 'lucide-react'

const DashboardPage = () => {
  const { user } = useAuthStore()
  const [stats, setStats] = useState(null)
  const [recentWorkouts, setRecentWorkouts] = useState([])
  const [routines, setRoutines] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchDashboardData()
  }, [])

  const fetchDashboardData = async () => {
    try {
      const [statsRes, workoutsRes, routinesRes] = await Promise.all([
        workoutsApi.getStats({ days: 30 }),
        workoutsApi.getAll({ page_size: 5 }),
        routinesApi.getAll({ page_size: 4 }),
      ])
      
      setStats(statsRes.data)
      setRecentWorkouts(workoutsRes.data.results || [])
      setRoutines(routinesRes.data.results || [])
    } catch (error) {
      console.error('Error fetching dashboard data:', error)
    } finally {
      setLoading(false)
    }
  }

  const statCards = [
    {
      title: 'Entrenamientos',
      value: stats?.total_workouts || 0,
      subtitle: 'último mes',
      icon: Activity,
      color: 'bg-blue-500',
    },
    {
      title: 'Tiempo Total',
      value: `${stats?.total_duration || 0} min`,
      subtitle: 'último mes',
      icon: Clock,
      color: 'bg-green-500',
    },
    {
      title: 'Promedio',
      value: `${Math.round(stats?.avg_duration || 0)} min`,
      subtitle: 'por sesión',
      icon: Target,
      color: 'bg-purple-500',
    },
    {
      title: 'Calorías',
      value: stats?.total_calories || 0,
      subtitle: 'quemadas',
      icon: Flame,
      color: 'bg-orange-500',
    },
  ]

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Bienvenida */}
      <div className="bg-gradient-to-r from-primary-600 to-primary-700 rounded-2xl p-6 text-white">
        <h1 className="text-2xl md:text-3xl font-bold">
          ¡Hola, {user?.first_name || user?.username}!
        </h1>
        <p className="mt-2 text-primary-100">
          Continúa con tu progreso en calistenia hoy
        </p>
      </div>

      {/* Tarjetas de estadísticas */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat, index) => {
          const Icon = stat.icon
          return (
            <div key={index} className="card">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500">{stat.title}</p>
                  <p className="text-2xl font-bold text-gray-900 mt-1">
                    {stat.value}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">{stat.subtitle}</p>
                </div>
                <div className={`${stat.color} p-3 rounded-lg`}>
                  <Icon className="w-6 h-6 text-white" />
                </div>
              </div>
            </div>
          )
        })}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Rutinas recientes */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">
              Mis Rutinas
            </h2>
            <Link 
              to="/routines" 
              className="text-sm text-primary-600 hover:text-primary-700"
            >
              Ver todas
            </Link>
          </div>
          
          {routines.length > 0 ? (
            <div className="space-y-3">
              {routines.map((routine) => (
                <Link
                  key={routine.id}
                  to={`/routines/${routine.id}`}
                  className="block p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-medium text-gray-900">
                        {routine.name}
                      </h3>
                      <p className="text-sm text-gray-500">
                        {routine.total_exercises} ejercicios
                      </p>
                    </div>
                    <ListTodo className="w-5 h-5 text-gray-400" />
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <ListTodo className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500 mb-4">No tienes rutinas aún</p>
              <Link to="/routines/create" className="btn-primary">
                Crear Rutina
              </Link>
            </div>
          )}
        </div>

        {/* Entrenamientos recientes */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">
              Entrenamientos Recientes
            </h2>
            <Link 
              to="/workouts" 
              className="text-sm text-primary-600 hover:text-primary-700"
            >
              Ver todos
            </Link>
          </div>
          
          {recentWorkouts.length > 0 ? (
            <div className="space-y-3">
              {recentWorkouts.map((workout) => (
                <div
                  key={workout.id}
                  className="flex items-center justify-between p-4 bg-gray-50 rounded-lg"
                >
                  <div className="flex items-center space-x-3">
                    <div className="bg-primary-100 p-2 rounded-lg">
                      <Activity className="w-5 h-5 text-primary-600" />
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">
                        {workout.routine_name || 'Entrenamiento'}
                      </p>
                      <p className="text-sm text-gray-500">
                        {new Date(workout.date).toLocaleDateString('es-ES')}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-medium text-gray-900">
                      {workout.duration_minutes || 0} min
                    </p>
                    {workout.feeling && (
                      <p className="text-xs text-gray-500">
                        {workout.feeling}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <Activity className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500 mb-4">No hay entrenamientos recientes</p>
              <Link to="/workouts" className="btn-primary">
                Registrar Entrenamiento
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Acciones rápidas */}
      <div className="card">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          Acciones Rápidas
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Link
            to="/routines/create"
            className="flex flex-col items-center p-4 bg-primary-50 rounded-lg hover:bg-primary-100 transition-colors"
          >
            <Plus className="w-8 h-8 text-primary-600 mb-2" />
            <span className="text-sm font-medium text-primary-700">
              Nueva Rutina
            </span>
          </Link>
          <Link
            to="/workouts"
            className="flex flex-col items-center p-4 bg-green-50 rounded-lg hover:bg-green-100 transition-colors"
          >
            <Activity className="w-8 h-8 text-green-600 mb-2" />
            <span className="text-sm font-medium text-green-700">
              Entrenar
            </span>
          </Link>
          <Link
            to="/progress"
            className="flex flex-col items-center p-4 bg-purple-50 rounded-lg hover:bg-purple-100 transition-colors"
          >
            <TrendingUp className="w-8 h-8 text-purple-600 mb-2" />
            <span className="text-sm font-medium text-purple-700">
              Ver Progreso
            </span>
          </Link>
          <Link
            to="/exercises"
            className="flex flex-col items-center p-4 bg-orange-50 rounded-lg hover:bg-orange-100 transition-colors"
          >
            <Calendar className="w-8 h-8 text-orange-600 mb-2" />
            <span className="text-sm font-medium text-orange-700">
              Ejercicios
            </span>
          </Link>
        </div>
      </div>
    </div>
  )
}

export default DashboardPage
