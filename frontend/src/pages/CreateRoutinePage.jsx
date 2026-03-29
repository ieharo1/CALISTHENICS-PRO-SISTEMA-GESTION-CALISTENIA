import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { routinesApi, exercisesApi } from '../api/services'
import { 
  ArrowLeft, 
  Plus, 
  Trash2, 
  Clock, 
  Repeat,
  Save
} from 'lucide-react'
import toast from 'react-hot-toast'

const CreateRoutinePage = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const isEditing = !!id

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    is_public: false,
  })
  const [selectedExercises, setSelectedExercises] = useState([])
  const [availableExercises, setAvailableExercises] = useState([])
  const [loading, setLoading] = useState(false)
  const [fetchLoading, setFetchLoading] = useState(true)

  useEffect(() => {
    fetchExercises()
    if (isEditing) {
      fetchRoutine()
    }
  }, [id])

  const fetchExercises = async () => {
    try {
      const response = await exercisesApi.getAll()
      setAvailableExercises(response.data.results || [])
    } catch (error) {
      toast.error('Error al cargar los ejercicios')
    }
  }

  const fetchRoutine = async () => {
    try {
      const response = await routinesApi.getById(id)
      const routine = response.data
      setFormData({
        name: routine.name,
        description: routine.description || '',
        is_public: routine.is_public,
      })
      setSelectedExercises(
        routine.routine_exercises?.map((re) => ({
          exercise_id: re.exercise.id,
          exercise_name: re.exercise.name,
          sets: re.sets,
          reps: re.reps,
          rest_time: re.rest_time,
          order: re.order,
          notes: re.notes || '',
        })) || []
      )
    } catch (error) {
      toast.error('Error al cargar la rutina')
      navigate('/routines')
    } finally {
      setFetchLoading(false)
    }
  }

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }))
  }

  const addExercise = (exerciseId) => {
    const exercise = availableExercises.find(e => e.id === parseInt(exerciseId))
    if (!exercise) return
    if (selectedExercises.find(e => e.exercise_id === exercise.id)) {
      toast.error('Este ejercicio ya está en la rutina')
      return
    }

    setSelectedExercises([
      ...selectedExercises,
      {
        exercise_id: exercise.id,
        exercise_name: exercise.name,
        sets: 3,
        reps: 10,
        rest_time: 60,
        order: selectedExercises.length,
        notes: '',
      },
    ])
  }

  const updateExercise = (index, field, value) => {
    const updated = [...selectedExercises]
    updated[index][field] = value
    setSelectedExercises(updated)
  }

  const removeExercise = (index) => {
    setSelectedExercises(selectedExercises.filter((_, i) => i !== index))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    
    if (!formData.name.trim()) {
      toast.error('El nombre es obligatorio')
      return
    }
    if (selectedExercises.length === 0) {
      toast.error('Agrega al menos un ejercicio')
      return
    }

    setLoading(true)

    try {
      const routineData = {
        ...formData,
        exercises: selectedExercises.map((ex, idx) => ({
          exercise_id: ex.exercise_id,
          sets: parseInt(ex.sets),
          reps: parseInt(ex.reps),
          rest_time: parseInt(ex.rest_time),
          order: idx,
          notes: ex.notes,
        })),
      }

      if (isEditing) {
        await routinesApi.update(id, routineData)
        toast.success('Rutina actualizada')
      } else {
        await routinesApi.create(routineData)
        toast.success('Rutina creada')
      }
      navigate('/routines')
    } catch (error) {
      toast.error('Error al guardar la rutina')
    } finally {
      setLoading(false)
    }
  }

  if (fetchLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600" />
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center space-x-4">
        <button
          onClick={() => navigate('/routines')}
          className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
        >
          <ArrowLeft className="w-6 h-6 text-gray-600" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {isEditing ? 'Editar Rutina' : 'Nueva Rutina'}
          </h1>
          <p className="text-gray-600">
            {isEditing ? 'Modifica tu rutina' : 'Crea una nueva rutina de entrenamiento'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Información básica */}
        <div className="card">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Información Básica
          </h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Nombre de la Rutina *
              </label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                className="input-field"
                placeholder="Ej: Rutina de fuerza superior"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Descripción
              </label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                className="input-field min-h-[100px]"
                placeholder="Describe tu rutina..."
              />
            </div>
            <div className="flex items-center">
              <input
                type="checkbox"
                id="is_public"
                name="is_public"
                checked={formData.is_public}
                onChange={handleChange}
                className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
              />
              <label htmlFor="is_public" className="ml-2 text-sm text-gray-700">
                Hacer esta rutina pública
              </label>
            </div>
          </div>
        </div>

        {/* Ejercicios */}
        <div className="card">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Ejercicios
          </h2>
          
          {/* Agregar ejercicio */}
          <div className="mb-6">
            <select
              onChange={(e) => {
                addExercise(e.target.value)
                e.target.value = ''
              }}
              className="input-field"
              defaultValue=""
            >
              <option value="" disabled>
                Seleccionar ejercicio para agregar...
              </option>
              {availableExercises.map((exercise) => (
                <option key={exercise.id} value={exercise.id}>
                  {exercise.name} ({exercise.get_muscle_group_display || exercise.muscle_group})
                </option>
              ))}
            </select>
          </div>

          {/* Lista de ejercicios seleccionados */}
          {selectedExercises.length > 0 ? (
            <div className="space-y-4">
              {selectedExercises.map((exercise, index) => (
                <div 
                  key={exercise.exercise_id}
                  className="p-4 bg-gray-50 rounded-lg"
                >
                  <div className="flex items-start justify-between mb-3">
                    <h3 className="font-medium text-gray-900">
                      {exercise.exercise_name}
                    </h3>
                    <button
                      type="button"
                      onClick={() => removeExercise(index)}
                      className="p-1 hover:bg-red-100 rounded transition-colors"
                    >
                      <Trash2 className="w-5 h-5 text-red-500" />
                    </button>
                  </div>
                  
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">
                        <Repeat className="w-3 h-3 inline mr-1" />
                        Series
                      </label>
                      <input
                        type="number"
                        value={exercise.sets}
                        onChange={(e) => updateExercise(index, 'sets', e.target.value)}
                        className="input-field text-sm"
                        min="1"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">
                        Repeticiones
                      </label>
                      <input
                        type="number"
                        value={exercise.reps}
                        onChange={(e) => updateExercise(index, 'reps', e.target.value)}
                        className="input-field text-sm"
                        min="1"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">
                        <Clock className="w-3 h-3 inline mr-1" />
                        Descanso (seg)
                      </label>
                      <input
                        type="number"
                        value={exercise.rest_time}
                        onChange={(e) => updateExercise(index, 'rest_time', e.target.value)}
                        className="input-field text-sm"
                        min="0"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 bg-gray-50 rounded-lg">
              <Plus className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">
                Agrega ejercicios a tu rutina
              </p>
            </div>
          )}
        </div>

        {/* Botones */}
        <div className="flex justify-end space-x-4">
          <button
            type="button"
            onClick={() => navigate('/routines')}
            className="btn-secondary"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={loading}
            className="btn-primary flex items-center"
          >
            {loading ? (
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2" />
            ) : (
              <Save className="w-5 h-5 mr-2" />
            )}
            {isEditing ? 'Actualizar' : 'Crear Rutina'}
          </button>
        </div>
      </form>
    </div>
  )
}

export default CreateRoutinePage
