import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { routinesApi } from '../api/services'
import { 
  ArrowLeft, 
  ListTodo, 
  Clock, 
  Repeat,
  Edit,
  Play
} from 'lucide-react'

const RoutineDetailPage = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const [routine, setRoutine] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchRoutine()
  }, [id])

  const fetchRoutine = async () => {
    try {
      const response = await routinesApi.getById(id)
      setRoutine(response.data)
    } catch (error) {
      navigate('/routines')
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600" />
      </div>
    )
  }

  if (!routine) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">Rutina no encontrada</p>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <button
            onClick={() => navigate('/routines')}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-6 h-6 text-gray-600" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              {routine.name}
            </h1>
            <p className="text-gray-600">
              {routine.total_exercises} ejercicios
            </p>
          </div>
        </div>
        <div className="flex space-x-2">
          <button
            onClick={() => navigate(`/routines/${id}/edit`)}
            className="btn-secondary flex items-center"
          >
            <Edit className="w-5 h-5 mr-2" />
            Editar
          </button>
          <button
            onClick={() => navigate('/workouts', { state: { routineId: id } })}
            className="btn-primary flex items-center"
          >
            <Play className="w-5 h-5 mr-2" />
            Entrenar
          </button>
        </div>
      </div>

      {/* Información */}
      <div className="card">
        <div className="flex items-center space-x-3 mb-4">
          <div className="bg-primary-100 p-3 rounded-lg">
            <ListTodo className="w-8 h-8 text-primary-600" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              {routine.name}
            </h2>
            <span className={`text-sm px-2 py-0.5 rounded-full ${
              routine.is_public 
                ? 'bg-green-100 text-green-700' 
                : 'bg-gray-100 text-gray-600'
            }`}>
              {routine.is_public ? 'Pública' : 'Privada'}
            </span>
          </div>
        </div>
        
        {routine.description && (
          <p className="text-gray-600 mb-4">{routine.description}</p>
        )}
        
        <div className="flex items-center text-sm text-gray-500">
          <span>
            Creada el {new Date(routine.created_at).toLocaleDateString('es-ES')}
          </span>
        </div>
      </div>

      {/* Ejercicios */}
      <div className="card">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          Ejercicios
        </h2>
        
        {routine.routine_exercises?.length > 0 ? (
          <div className="space-y-4">
            {routine.routine_exercises.map((re, index) => (
              <div 
                key={re.id}
                className="flex items-center p-4 bg-gray-50 rounded-lg"
              >
                <div className="flex-shrink-0 w-8 h-8 bg-primary-100 rounded-full flex items-center justify-center mr-4">
                  <span className="text-primary-600 font-semibold">
                    {index + 1}
                  </span>
                </div>
                
                <div className="flex-grow">
                  <h3 className="font-medium text-gray-900">
                    {re.exercise.name}
                  </h3>
                  <p className="text-sm text-gray-500">
                    {re.exercise.get_difficulty_display || re.exercise.difficulty} •{' '}
                    {re.exercise.get_muscle_group_display || re.exercise.muscle_group}
                  </p>
                </div>
                
                <div className="flex items-center space-x-6 text-sm">
                  <div className="text-center">
                    <Repeat className="w-4 h-4 text-gray-400 mx-auto mb-1" />
                    <span className="text-gray-600">{re.sets} series</span>
                  </div>
                  <div className="text-center">
                    <span className="text-gray-600">{re.reps} reps</span>
                  </div>
                  <div className="text-center">
                    <Clock className="w-4 h-4 text-gray-400 mx-auto mb-1" />
                    <span className="text-gray-600">{re.rest_time}s</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8 bg-gray-50 rounded-lg">
            <ListTodo className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500">
              Esta rutina no tiene ejercicios
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

export default RoutineDetailPage
