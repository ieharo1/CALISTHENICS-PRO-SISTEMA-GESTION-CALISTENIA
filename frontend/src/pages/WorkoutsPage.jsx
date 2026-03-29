import { useState, useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { workoutsApi, routinesApi, exercisesApi } from '../api/services'
import { 
  Activity, 
  Play, 
  Clock, 
  Save,
  Plus,
  Trash2,
  CheckCircle
} from 'lucide-react'
import toast from 'react-hot-toast'

const WorkoutsPage = () => {
  const location = useLocation()
  const [workouts, setWorkouts] = useState([])
  const [routines, setRoutines] = useState([])
  const [exercises, setExercises] = useState([])
  const [loading, setLoading] = useState(true)
  const [showNewWorkout, setShowNewWorkout] = useState(!!location.state?.routineId)
  
  const [newWorkout, setNewWorkout] = useState({
    routine: location.state?.routineId || '',
    date: new Date().toISOString().split('T')[0],
    start_time: new Date().toTimeString().slice(0, 5),
    notes: '',
    feeling: '',
    exercises: [],
  })

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      const [workoutsRes, routinesRes, exercisesRes] = await Promise.all([
        workoutsApi.getAll(),
        routinesApi.getAll(),
        exercisesApi.getAll(),
      ])
      setWorkouts(workoutsRes.data.results || [])
      setRoutines(routinesRes.data.results || [])
      setExercises(exercisesRes.data.results || [])
    } catch (error) {
      toast.error('Error al cargar los datos')
    } finally {
      setLoading(false)
    }
  }

  const addExerciseToWorkout = (exerciseId) => {
    const exercise = exercises.find(e => e.id === parseInt(exerciseId))
    if (!exercise) return
    
    setNewWorkout({
      ...newWorkout,
      exercises: [
        ...newWorkout.exercises,
        {
          exercise_id: exercise.id,
          exercise_name: exercise.name,
          sets_completed: 3,
          reps_completed: 10,
        },
      ],
    })
  }

  const updateExerciseInWorkout = (index, field, value) => {
    const updated = [...newWorkout.exercises]
    updated[index][field] = value
    setNewWorkout({ ...newWorkout, exercises: updated })
  }

  const removeExerciseFromWorkout = (index) => {
    setNewWorkout({
      ...newWorkout,
      exercises: newWorkout.exercises.filter((_, i) => i !== index),
    })
  }

  const handleSaveWorkout = async () => {
    if (newWorkout.exercises.length === 0) {
      toast.error('Agrega al menos un ejercicio')
      return
    }

    try {
      const workoutData = {
        routine: newWorkout.routine || null,
        date: newWorkout.date,
        start_time: newWorkout.start_time,
        notes: newWorkout.notes,
        feeling: newWorkout.feeling,
        exercises: newWorkout.exercises.map((ex, idx) => ({
          exercise_id: ex.exercise_id,
          sets_completed: parseInt(ex.sets_completed),
          reps_completed: parseInt(ex.reps_completed),
          order: idx,
        })),
      }

      await workoutsApi.create(workoutData)
      toast.success('Entrenamiento guardado')
      setShowNewWorkout(false)
      setNewWorkout({
        routine: '',
        date: new Date().toISOString().split('T')[0],
        start_time: new Date().toTimeString().slice(0, 5),
        notes: '',
        feeling: '',
        exercises: [],
      })
      fetchData()
    } catch (error) {
      toast.error('Error al guardar el entrenamiento')
    }
  }

  const feelings = [
    { value: 'great', label: 'Excelente', emoji: '😄' },
    { value: 'good', label: 'Bien', emoji: '🙂' },
    { value: 'normal', label: 'Normal', emoji: '😐' },
    { value: 'bad', label: 'Mal', emoji: '😕' },
    { value: 'terrible', label: 'Terrible', emoji: '😩' },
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
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Entrenamientos</h1>
          <p className="text-gray-600">
            Registra y revisa tus sesiones de entrenamiento
          </p>
        </div>
        {!showNewWorkout && (
          <button
            onClick={() => setShowNewWorkout(true)}
            className="btn-primary flex items-center"
          >
            <Plus className="w-5 h-5 mr-2" />
            Nuevo Entrenamiento
          </button>
        )}
      </div>

      {/* Formulario nuevo entrenamiento */}
      {showNewWorkout && (
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">
              <Play className="w-5 h-5 inline mr-2" />
              Registrar Entrenamiento
            </h2>
            <button
              onClick={() => setShowNewWorkout(false)}
              className="text-gray-500 hover:text-gray-700"
            >
              Cancelar
            </button>
          </div>

          <div className="space-y-4">
            {/* Información básica */}
            <div className="grid md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Rutina (opcional)
                </label>
                <select
                  value={newWorkout.routine}
                  onChange={(e) => setNewWorkout({ ...newWorkout, routine: e.target.value })}
                  className="input-field"
                >
                  <option value="">Sin rutina específica</option>
                  {routines.map((routine) => (
                    <option key={routine.id} value={routine.id}>
                      {routine.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Fecha
                </label>
                <input
                  type="date"
                  value={newWorkout.date}
                  onChange={(e) => setNewWorkout({ ...newWorkout, date: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Hora de inicio
                </label>
                <input
                  type="time"
                  value={newWorkout.start_time}
                  onChange={(e) => setNewWorkout({ ...newWorkout, start_time: e.target.value })}
                  className="input-field"
                />
              </div>
            </div>

            {/* Sentimiento */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                ¿Cómo te sentiste?
              </label>
              <div className="flex flex-wrap gap-2">
                {feelings.map((f) => (
                  <button
                    key={f.value}
                    type="button"
                    onClick={() => setNewWorkout({ ...newWorkout, feeling: f.value })}
                    className={`px-4 py-2 rounded-lg border transition-colors ${
                      newWorkout.feeling === f.value
                        ? 'border-primary-500 bg-primary-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <span className="mr-2">{f.emoji}</span>
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Ejercicios */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Ejercicios
              </label>
              <select
                onChange={(e) => {
                  addExerciseToWorkout(e.target.value)
                  e.target.value = ''
                }}
                className="input-field mb-4"
                defaultValue=""
              >
                <option value="" disabled>
                  Agregar ejercicio...
                </option>
                {exercises.map((exercise) => (
                  <option key={exercise.id} value={exercise.id}>
                    {exercise.name}
                  </option>
                ))}
              </select>

              {newWorkout.exercises.length > 0 && (
                <div className="space-y-3">
                  {newWorkout.exercises.map((ex, index) => (
                    <div key={index} className="flex items-center p-3 bg-gray-50 rounded-lg">
                      <span className="flex-grow font-medium text-gray-900">
                        {ex.exercise_name}
                      </span>
                      <div className="flex items-center space-x-3">
                        <input
                          type="number"
                          value={ex.sets_completed}
                          onChange={(e) => updateExerciseInWorkout(index, 'sets_completed', e.target.value)}
                          className="w-20 input-field text-sm"
                          placeholder="Series"
                          min="1"
                        />
                        <span className="text-gray-500">x</span>
                        <input
                          type="number"
                          value={ex.reps_completed}
                          onChange={(e) => updateExerciseInWorkout(index, 'reps_completed', e.target.value)}
                          className="w-20 input-field text-sm"
                          placeholder="Reps"
                          min="1"
                        />
                        <button
                          type="button"
                          onClick={() => removeExerciseFromWorkout(index)}
                          className="p-1 hover:bg-red-100 rounded"
                        >
                          <Trash2 className="w-5 h-5 text-red-500" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Notas */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Notas
              </label>
              <textarea
                value={newWorkout.notes}
                onChange={(e) => setNewWorkout({ ...newWorkout, notes: e.target.value })}
                className="input-field"
                placeholder="Notas sobre el entrenamiento..."
                rows="2"
              />
            </div>

            {/* Guardar */}
            <div className="flex justify-end">
              <button
                onClick={handleSaveWorkout}
                className="btn-primary flex items-center"
              >
                <Save className="w-5 h-5 mr-2" />
                Guardar Entrenamiento
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lista de entrenamientos */}
      <div className="card">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          Historial de Entrenamientos
        </h2>
        
        {workouts.length > 0 ? (
          <div className="space-y-3">
            {workouts.map((workout) => (
              <div 
                key={workout.id}
                className="flex items-center justify-between p-4 bg-gray-50 rounded-lg"
              >
                <div className="flex items-center space-x-4">
                  <div className="bg-green-100 p-2 rounded-lg">
                    <Activity className="w-6 h-6 text-green-600" />
                  </div>
                  <div>
                    <p className="font-medium text-gray-900">
                      {workout.routine_name || 'Entrenamiento libre'}
                    </p>
                    <p className="text-sm text-gray-500">
                      {new Date(workout.date).toLocaleDateString('es-ES')}
                      {workout.feeling && ` • ${workout.feeling}`}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-medium text-gray-900">
                    {workout.duration_minutes || 0} min
                  </p>
                  <p className="text-sm text-gray-500">
                    {workout.total_exercises} ejercicios
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-12">
            <Activity className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              No hay entrenamientos
            </h3>
            <p className="text-gray-500 mb-6">
              Comienza a registrar tus sesiones de entrenamiento
            </p>
            <button
              onClick={() => setShowNewWorkout(true)}
              className="btn-primary"
            >
              Registrar Primer Entrenamiento
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export default WorkoutsPage
