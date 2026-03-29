import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { routinesApi } from '../api/services'
import { Plus, ListTodo, Trash2, Edit, Eye, Search } from 'lucide-react'
import toast from 'react-hot-toast'

const RoutinesPage = () => {
  const [routines, setRoutines] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')

  useEffect(() => {
    fetchRoutines()
  }, [])

  const fetchRoutines = async () => {
    try {
      const response = await routinesApi.getAll()
      setRoutines(response.data.results || [])
    } catch (error) {
      toast.error('Error al cargar las rutinas')
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (id) => {
    if (!confirm('¿Estás seguro de eliminar esta rutina?')) return
    
    try {
      await routinesApi.delete(id)
      setRoutines(routines.filter(r => r.id !== id))
      toast.success('Rutina eliminada')
    } catch (error) {
      toast.error('Error al eliminar la rutina')
    }
  }

  const filteredRoutines = routines.filter(routine =>
    routine.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    routine.description?.toLowerCase().includes(searchTerm.toLowerCase())
  )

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
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Mis Rutinas</h1>
          <p className="text-gray-600">
            Gestiona tus rutinas de entrenamiento
          </p>
        </div>
        <Link to="/routines/create" className="btn-primary flex items-center">
          <Plus className="w-5 h-5 mr-2" />
          Nueva Rutina
        </Link>
      </div>

      {/* Búsqueda */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
        <input
          type="text"
          placeholder="Buscar rutinas..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="input-field pl-10"
        />
      </div>

      {/* Lista de rutinas */}
      {filteredRoutines.length > 0 ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredRoutines.map((routine) => (
            <div key={routine.id} className="card-hover">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center space-x-3">
                  <div className="bg-primary-100 p-2 rounded-lg">
                    <ListTodo className="w-6 h-6 text-primary-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900">
                      {routine.name}
                    </h3>
                    <p className="text-sm text-gray-500">
                      {routine.total_exercises} ejercicios
                    </p>
                  </div>
                </div>
                <div className="flex space-x-1">
                  <Link
                    to={`/routines/${routine.id}`}
                    className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                    title="Ver"
                  >
                    <Eye className="w-5 h-5 text-gray-500" />
                  </Link>
                  <Link
                    to={`/routines/${routine.id}/edit`}
                    className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                    title="Editar"
                  >
                    <Edit className="w-5 h-5 text-gray-500" />
                  </Link>
                  <button
                    onClick={() => handleDelete(routine.id)}
                    className="p-2 hover:bg-red-50 rounded-lg transition-colors"
                    title="Eliminar"
                  >
                    <Trash2 className="w-5 h-5 text-red-500" />
                  </button>
                </div>
              </div>
              
              {routine.description && (
                <p className="text-sm text-gray-600 mb-4 line-clamp-2">
                  {routine.description}
                </p>
              )}
              
              <div className="flex items-center justify-between text-sm text-gray-500">
                <span>
                  {routine.is_public ? 'Pública' : 'Privada'}
                </span>
                <span>
                  {new Date(routine.created_at).toLocaleDateString('es-ES')}
                </span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="card text-center py-12">
          <ListTodo className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            No tienes rutinas
          </h3>
          <p className="text-gray-500 mb-6">
            Crea tu primera rutina de entrenamiento
          </p>
          <Link to="/routines/create" className="btn-primary">
            Crear Rutina
          </Link>
        </div>
      )}
    </div>
  )
}

export default RoutinesPage
