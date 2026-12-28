import axios from 'axios'
import { useSession } from '../store/session'

export const API_URL = import.meta.env.VITE_API_URL || '/api/v1'

const api = axios.create({ baseURL: API_URL })

api.interceptors.request.use((config) => {
  const { access, activeGymId, activeBranchId, memberships } = useSession.getState()
  if (access) config.headers.Authorization = `Bearer ${access}`
  if (activeGymId) config.headers['X-Gym-ID'] = activeGymId
  const m = memberships.find((x) => x.gym.id === activeGymId)
  if (activeBranchId && m?.branches?.some((b) => b.id === activeBranchId) && !config.headers['X-Branch-ID']) {
    config.headers['X-Branch-ID'] = activeBranchId
  }
  return config
})

let refreshing = null

api.interceptors.response.use(
  (r) => r,
  async (error) => {
    const original = error.config
    const { refresh, setTokens, logout } = useSession.getState()
    if (error.response?.status === 401 && refresh && !original._retry && !original.url.includes('/auth/')) {
      original._retry = true
      try {
        refreshing = refreshing || axios.post(`${API_URL}/auth/token/refresh/`, { refresh })
        const { data } = await refreshing
        setTokens(data.access, data.refresh)
        original.headers.Authorization = `Bearer ${data.access}`
        return api(original)
      } catch (e) {
        logout()
        window.location.assign('/entrar')
        return Promise.reject(e)
      } finally {
        refreshing = null
      }
    }
    // los errores de un campo llegan a veces como texto y a veces como lista: siempre lista
    const details = error.response?.data?.details
    if (details && typeof details === 'object' && !Array.isArray(details)) {
      Object.keys(details).forEach((k) => {
        if (typeof details[k] === 'string') details[k] = [details[k]]
      })
    }
    return Promise.reject(error)
  },
)

/** Mensaje legible de un error de la API. */
const FIELD_LABELS = {
  name: 'Nombre', first_name: 'Nombre', last_name: 'Apellido', email: 'Correo', phone: 'Teléfono', price: 'Precio',
  duration_days: 'Duración', visits_limit: 'Visitas', amount: 'Monto', start_time: 'Hora', weekday: 'Día', capacity: 'Cupos',
  password: 'Contraseña', new_password: 'Contraseña nueva', current_password: 'Contraseña actual', code: 'Código',
  plan_id: 'Plan', member_id: 'Socio', date: 'Fecha', stock: 'Stock', sku: 'Código', quantity: 'Cantidad',
  title: 'Título', body: 'Texto', reason: 'Motivo', customer_id: 'Identificación', customer_name: 'Cliente', ruc: 'RUC', id_number: 'Cédula', guest_name: 'Invitado', end_time: 'Salida', clock_out: 'Salida', clock_in: 'Entrada', to_branch_id: 'Sede de destino', method: 'Forma de pago', items: 'Productos', legal_name: 'Razón social', head_office_address: 'Dirección matriz', cost: 'Costo', tax_rate: 'IVA', starts_at: 'Inicio', ends_at: 'Fin', rating: 'Calificación',
}

/** Mensaje claro para el usuario; si el error es de un campo, dice cuál. */
export function errorMessage(error, fallback = 'Algo salió mal. Intenta de nuevo.') {
  const data = error?.response?.data
  if (!data) return error?.message === 'Network Error' ? 'No hay conexión con el servidor.' : fallback
  const details = data.details
  if (details && typeof details === 'object' && !Array.isArray(details)) {
    const [field, msgs] = Object.entries(details)[0] || []
    const msg = Array.isArray(msgs) ? msgs[0] : typeof msgs === 'string' ? msgs : null
    if (field && msg && field !== 'non_field_errors' && field !== 'detail' && FIELD_LABELS[field]) return `${FIELD_LABELS[field]}: ${msg}`
  }
  return data.message || data.detail || fallback
}

export default api
