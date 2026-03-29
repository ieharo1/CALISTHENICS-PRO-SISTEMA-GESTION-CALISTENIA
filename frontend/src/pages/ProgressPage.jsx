import { useState, useEffect } from 'react'
import { progressApi, exercisesApi } from '../api/services'
import { 
  TrendingUp, 
  Plus, 
  Calendar,
  LineChart,
  Target
} from 'lucide-react'
import toast from 'react-hot-toast'
import {
  LineChart as RechartsLineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'

const ProgressPage = () => {
  const [progress, setProgress] = useState([])
  const [stats, setStats] = useState([])
  const [exercises, setExercises] = useState([])
  const [selectedExercise, setSelectedExercise] = useState('')
  const [chartData, setChartData] = useState([])
  const [loading, setLoading] = useState(true)
  const [showAddProgress, setShowAddProgress] = useState(false)
  
  const [newProgress, setNewProgress] = useState({
    exercise: '',
    reps: '',
    sets: '',
    weight: '',
    date: new Date().toISOString().split('T')[0],
    notes: '',
  })

  useEffect(() => {
    fetchData()
  }, [])

  useEffect(() => {
    if (selectedExercise) {
      fetchChartData()
    }
  }, [selectedExercise])

  const fetchData = async () => {
    try {
      const [progressRes, statsRes, exercisesRes] = await Promise.all([
        progressApi.getAll(),
        progressApi.getStats(),
        exercisesApi.getAll(),
      ])
      setProgress(progressRes.data.results || [])
      setStats(statsRes.data || [])
      setExercises(exercisesRes.data.results || [])
      
      if (exercisesRes.data.results?.length > 0) {
        setSelectedExercise(exercisesRes.data.results[0].id)
      }
    } catch (error) {
      toast.error('Error al cargar los datos')
    } finally {
      setLoading(false)
    }
  }

  const fetchChartData = async () => {
    try {
      const response = await progressApi.getChartData(selectedExercise)
      setChartData(response.data || [])
    } catch (error) {
      console.error('Error fetching chart data:', error)
    }
  }

  const handleSaveProgress = async () => {
    if (!newProgress.exercise || !newProgress.reps || !newProgress.sets) {
      toast.error('Completa los campos obligatorios')
      return
    }

    try {
      await progressApi.create({
        exercise: parseInt(newProgress.exercise),
        reps: parseInt(newProgress.reps),
        sets: parseInt(newProgress.sets),
        weight: newProgress.weight ? parseFloat(newProgress.weight) : null,
        date: newProgress.date,
        notes: newProgress.notes,
      })
      toast.success('Progreso registrado')
      setShowAddProgress(false)
      setNewProgress({
        exercise: '',
        reps: '',
        sets: '',
        weight: '',
        date: new Date().toISOString().split('T')[0],
        notes: '',
      })
      fetchData()
    } catch (error) {
      toast.error('Error al guardar el progreso')
    }
  }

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
          <h1 className="text-2xl font-bold text-gray-900">Mi Progreso</h1>
          <p className="text-gray-600">
            Sigue tu evolución en cada ejercicio
          </p>
        </div>
        <button
          onClick={() => setShowAddProgress(true)}
          className="btn-primary flex items-center"
        >
          <Plus className="w-5 h-5 mr-2" />
          Registrar Progreso
        </button>
      </div>

      {/* Formulario nuevo progreso */}
      {showAddProgress && (
        <div className="card">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            <TrendingUp className="w-5 h-5 inline mr-2" />
            Registrar Progreso
          </h2>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Ejercicio *
              </label>
              <select
                value={newProgress.exercise}
                onChange={(e) => setNewProgress({ ...newProgress, exercise: e.target.value })}
                className="input-field"
              >
                <option value="">Seleccionar...</option>
                {exercises.map((exercise) => (
                  <option key={exercise.id} value={exercise.id}>
                    {exercise.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Series *
              </label>
              <input
                type="number"
                value={newProgress.sets}
                onChange={(e) => setNewProgress({ ...newProgress, sets: e.target.value })}
                className="input-field"
                min="1"
                placeholder="3"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Repeticiones *
              </label>
              <input
                type="number"
                value={newProgress.reps}
                onChange={(e) => setNewProgress({ ...newProgress, reps: e.target.value })}
                className="input-field"
                min="1"
                placeholder="10"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Peso (kg)
              </label>
              <input
                type="number"
                value={newProgress.weight}
                onChange={(e) => setNewProgress({ ...newProgress, weight: e.target.value })}
                className="input-field"
                step="0.1"
                placeholder="0"
              />
            </div>
          </div>
          
          <div className="mt-4 flex justify-end space-x-3">
            <button
              onClick={() => setShowAddProgress(false)}
              className="btn-secondary"
            >
              Cancelar
            </button>
            <button
              onClick={handleSaveProgress}
              className="btn-primary"
            >
              Guardar
            </button>
          </div>
        </div>
      )}

      {/* Estadísticas por ejercicio */}
      <div className="card">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          <Target className="w-5 h-5 inline mr-2" />
          Estadísticas por Ejercicio
        </h2>
        
        {stats.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-600">
                    Ejercicio
                  </th>
                  <th className="text-center py-3 px-4 text-sm font-medium text-gray-600">
                    Sesiones
                  </th>
                  <th className="text-center py-3 px-4 text-sm font-medium text-gray-600">
                    Máx Series
                  </th>
                  <th className="text-center py-3 px-4 text-sm font-medium text-gray-600">
                    Máx Reps
                  </th>
                  <th className="text-center py-3 px-4 text-sm font-medium text-gray-600">
                    Mejora Reps
                  </th>
                </tr>
              </thead>
              <tbody>
                {stats.map((stat) => (
                  <tr 
                    key={stat.exercise_id}
                    className="border-b hover:bg-gray-50 cursor-pointer"
                    onClick={() => setSelectedExercise(stat.exercise_id)}
                  >
                    <td className="py-3 px-4 font-medium text-gray-900">
                      {stat.exercise_name}
                    </td>
                    <td className="py-3 px-4 text-center text-gray-600">
                      {stat.total_sessions}
                    </td>
                    <td className="py-3 px-4 text-center text-gray-600">
                      {stat.max_sets}
                    </td>
                    <td className="py-3 px-4 text-center text-gray-600">
                      {stat.max_reps}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className={`font-medium ${
                        stat.reps_improvement > 0 ? 'text-green-600' : 
                        stat.reps_improvement < 0 ? 'text-red-600' : 'text-gray-600'
                      }`}>
                        {stat.reps_improvement > 0 ? '+' : ''}{stat.reps_improvement}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-8 text-gray-500">
            No hay estadísticas disponibles. Comienza a registrar tu progreso.
          </div>
        )}
      </div>

      {/* Gráfica de progreso */}
      {selectedExercise && chartData.length > 0 && (
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">
              <LineChart className="w-5 h-5 inline mr-2" />
              Evolución
            </h2>
            <select
              value={selectedExercise}
              onChange={(e) => setSelectedExercise(parseInt(e.target.value))}
              className="input-field w-auto"
            >
              {exercises.map((exercise) => (
                <option key={exercise.id} value={exercise.id}>
                  {exercise.name}
                </option>
              ))}
            </select>
          </div>
          
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <RechartsLineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="date" 
                  tickFormatter={(date) => new Date(date).toLocaleDateString('es-ES')}
                />
                <YAxis />
                <Tooltip 
                  labelFormatter={(date) => new Date(date).toLocaleDateString('es-ES')}
                />
                <Line 
                  type="monotone" 
                  dataKey="reps" 
                  stroke="#3b82f6" 
                  name="Repeticiones"
                  strokeWidth={2}
                />
                <Line 
                  type="monotone" 
                  dataKey="sets" 
                  stroke="#10b981" 
                  name="Series"
                  strokeWidth={2}
                />
              </RechartsLineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Historial reciente */}
      <div className="card">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          <Calendar className="w-5 h-5 inline mr-2" />
          Historial Reciente
        </h2>
        
        {progress.length > 0 ? (
          <div className="space-y-3">
            {progress.slice(0, 10).map((p) => (
              <div 
                key={p.id}
                className="flex items-center justify-between p-4 bg-gray-50 rounded-lg"
              >
                <div>
                  <p className="font-medium text-gray-900">
                    {p.exercise_name || p.exercise?.name}
                  </p>
                  <p className="text-sm text-gray-500">
                    {new Date(p.date).toLocaleDateString('es-ES')}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-medium text-gray-900">
                    {p.sets} x {p.reps}
                  </p>
                  {p.weight && (
                    <p className="text-sm text-gray-500">
                      {p.weight} kg
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8 text-gray-500">
            No hay registros de progreso
          </div>
        )}
      </div>
    </div>
  )
}

export default ProgressPage
