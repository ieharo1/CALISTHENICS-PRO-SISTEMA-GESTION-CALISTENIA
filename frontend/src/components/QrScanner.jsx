import { useEffect, useRef, useState } from 'react'
import { Camera, CameraOff } from 'lucide-react'
import { Modal } from './ui'

/** Lee el QR del pase con la cámara (BarcodeDetector del navegador). */
export default function QrScanner({ open, onClose, onCode }) {
  const video = useRef(null)
  const [error, setError] = useState(null)
  useEffect(() => {
    if (!open) return undefined
    let stream
    let timer
    let stopped = false
    const start = async () => {
      if (!('BarcodeDetector' in window)) {
        setError('Este navegador no lee códigos QR con la cámara. Usa Chrome en Android o un lector USB: el lector escribe el código en el buscador y se registra solo.')
        return
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
        if (stopped) return
        video.current.srcObject = stream
        await video.current.play()
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] })
        const tick = async () => {
          if (stopped) return
          try {
            const codes = await detector.detect(video.current)
            if (codes[0]?.rawValue) {
              onCode(codes[0].rawValue)
              return
            }
          } catch { /* sigue intentando */ }
          timer = setTimeout(tick, 250)
        }
        tick()
      } catch {
        setError('No pudimos abrir la cámara. Revisa el permiso de cámara del navegador.')
      }
    }
    setError(null)
    start()
    return () => {
      stopped = true
      clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [open])
  return (
    <Modal open={open} onClose={onClose} title="Escanear pase" subtitle="Apunta la cámara al QR que el socio abre en su app.">
      {error ? (
        <div className="flex flex-col items-center gap-3 py-8 text-center"><CameraOff className="h-10 w-10 text-ink-500" /><p className="max-w-sm text-sm text-ink-300">{error}</p></div>
      ) : (
        <div className="relative overflow-hidden rounded-2xl bg-black">
          <video ref={video} muted playsInline className="aspect-square w-full object-cover" />
          <div className="pointer-events-none absolute inset-[18%] rounded-3xl border-4 border-white/80" />
          <p className="absolute inset-x-0 bottom-3 flex items-center justify-center gap-2 text-xs text-white/80"><Camera className="h-3.5 w-3.5" />Buscando código…</p>
        </div>
      )}
    </Modal>
  )
}
