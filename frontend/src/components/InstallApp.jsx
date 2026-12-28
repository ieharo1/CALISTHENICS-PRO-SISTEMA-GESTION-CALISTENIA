import { useState } from 'react'
import { Download, Share, Smartphone, X } from 'lucide-react'
import { isIos, useInstall } from '../lib/pwa'
import { Button } from './ui'

const KEY = 'calipro-install-hidden'

/** Invita a instalar la app en el celular. En iPhone explica los dos toques de Safari. */
export default function InstallApp({ dismissible = true }) {
  const { prompt, installed, install } = useInstall()
  const [hidden, setHidden] = useState(() => dismissible && localStorage.getItem(KEY) === '1')
  const ios = isIos()
  if (installed || hidden || (!prompt && !ios)) return null
  const hide = () => { localStorage.setItem(KEY, '1'); setHidden(true) }
  return (
    <div className="relative flex items-center gap-4 rounded-card bg-gradient-to-r from-brand/20 to-transparent p-4 ring-1 ring-brand/30">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand text-white"><Smartphone className="h-5 w-5" /></span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-white">Instala la app en tu celular</p>
        <p className="text-sm text-ink-300">
          {ios ? <>En Safari toca <Share className="inline h-3.5 w-3.5" /> Compartir y luego «Agregar a inicio».</> : 'Abre tu pase y tus entrenos de un toque, a pantalla completa.'}
        </p>
      </div>
      {!ios && <Button size="sm" icon={Download} onClick={install}>Instalar</Button>}
      {dismissible && <button onClick={hide} aria-label="Ocultar" className="absolute right-2 top-2 rounded-lg p-1 text-ink-500 hover:text-white"><X className="h-4 w-4" /></button>}
    </div>
  )
}
