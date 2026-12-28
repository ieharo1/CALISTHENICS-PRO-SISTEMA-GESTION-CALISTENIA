import axios from 'axios'
import { useSession } from '../store/session'

export const API_URL = import.meta.env.VITE_API_URL || '/api/v1'

const api = axios.create({ baseURL: API_URL })

api.interceptors.request.use((config) => {
  const { access, activeGymId } = useSession.getState()
  if (access) config.headers.Authorization = `Bearer ${access}`
  if (activeGymId) config.headers['X-Gym-ID'] = activeGymId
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
    return Promise.reject(error)
  },
)

/** Mensaje legible de un error de la API. */
export function errorMessage(error, fallback = 'Algo salió mal. Intenta de nuevo.') {
  const data = error?.response?.data
  if (!data) return error?.message === 'Network Error' ? 'No hay conexión con el servidor.' : fallback
  return data.message || data.detail || fallback
}

export default api
