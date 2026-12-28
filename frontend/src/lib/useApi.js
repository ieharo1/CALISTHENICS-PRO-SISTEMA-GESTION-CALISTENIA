import { useCallback, useEffect, useRef, useState } from 'react'
import api from './api'
import { useSession } from '../store/session'

/** Carga datos de la API y los recarga cuando cambian la ruta, los parámetros o el gimnasio activo. */
export function useApi(url, params) {
  const gymId = useSession((s) => s.activeGymId)
  const branchId = useSession((s) => s.activeBranchId)
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(Boolean(url))
  const key = JSON.stringify(params || {})
  const alive = useRef(true)

  const load = useCallback(async () => {
    if (!url) return
    setLoading(true)
    try {
      const res = await api.get(url, { params })
      if (alive.current) {
        setData(res.data)
        setError(null)
      }
    } catch (e) {
      if (alive.current) setError(e)
    } finally {
      if (alive.current) setLoading(false)
    }
  }, [url, key, gymId, branchId])

  useEffect(() => {
    alive.current = true
    load()
    return () => {
      alive.current = false
    }
  }, [load])

  return { data, error, loading, reload: load, setData }
}

export function useDebounced(value, delay = 300) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return v
}
