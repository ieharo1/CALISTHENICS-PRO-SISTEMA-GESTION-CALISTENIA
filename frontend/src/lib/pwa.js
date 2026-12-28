import { create } from 'zustand'

/** Guarda el aviso del navegador para instalar la app y si ya está instalada. */
export const useInstall = create((set, get) => ({
  prompt: null,
  installed: typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true),
  install: async () => {
    const p = get().prompt
    if (!p) return false
    p.prompt()
    const { outcome } = await p.userChoice
    set({ prompt: null, installed: outcome === 'accepted' })
    return outcome === 'accepted'
  },
}))

export const isIos = () => typeof navigator !== 'undefined' && /iPhone|iPad|iPod/.test(navigator.userAgent)

export function setupPwa() {
  if (typeof window === 'undefined') return
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    useInstall.setState({ prompt: e })
  })
  window.addEventListener('appinstalled', () => useInstall.setState({ installed: true, prompt: null }))
  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))
  }
}
