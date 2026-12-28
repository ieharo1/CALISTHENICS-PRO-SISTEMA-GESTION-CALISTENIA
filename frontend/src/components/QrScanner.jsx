import { useEffect, useRef, useState } from 'react'
import { Camera, CameraOff } from 'lucide-react'
import jsQR from 'jsqr'
import { Modal } from './ui'

/** Lee el QR del pase con la cámara: BarcodeDetector si el navegador lo trae y, si no, jsQR. */
export default function QrScanner({ open, onClose, onCode }) {
  const video = useRef(null)
  const [error, setError] = useState(null)
  useEffect(() => {
    if (!open) return undefined
    let stream
    let timer
    let stopped = false
    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Este navegador no puede usar la cámara. Usa un lector USB: escribe el código en el buscador y se registra solo.')
        return
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
        if (stopped) return
        video.current.srcObject = stream
        await video.current.play()
        const detector = 'BarcodeDetector' in window ? new window.BarcodeDetector({ formats: ['qr_code'] }) : null
        const canvas = document.createElement('canvas')
        const read = async () => {
          if (detector) return (await detector.detect(video.current))[0]?.rawValue
          const v = video.current
          if (!v || v.readyState < 2) return null
          canvas.width = v.videoWidth; canvas.height = v.videoHeight
          const ctx = canvas.getContext('2d', { willReadFrequently: true })
          ctx.drawImage(v, 0, 0)
          return jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)?.data
        }
        const tick = async () => {
          if (stopped) return
          try {
            const code = await read()
            if (code) {
              onCode(code)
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
