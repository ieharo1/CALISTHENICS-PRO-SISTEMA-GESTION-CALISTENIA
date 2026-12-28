import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { Crown, RefreshCw, ShieldCheck } from 'lucide-react'
import api from '../../lib/api'
import { shortDate } from '../../lib/format'
import { PageHeader, PageLoader } from '../../components/ui'

/** Pase de entrada: un QR que se renueva solo para que no sirva una captura de pantalla vieja. */
export default function MyPass() {
  const [pass, setPass] = useState(null)
  const [left, setLeft] = useState(0)
  const canvas = useRef(null)

  const load = async () => {
    const { data } = await api.get('/gym/me/pass/')
    setPass(data)
    setLeft(Math.min(60, data.expires_in - 10))
  }
  useEffect(() => {
    load()
  }, [])
  useEffect(() => {
    if (!pass || !canvas.current) return
    QRCode.toCanvas(canvas.current, pass.token, { width: 280, margin: 1, color: { dark: '#0F131A', light: '#F2F0EA' }, errorCorrectionLevel: 'M' })
  }, [pass])
  useEffect(() => {
    const t = setInterval(() => setLeft((s) => {
      if (s <= 1) {
        load()
        return 60
      }
      return s - 1
    }), 1000)
    return () => clearInterval(t)
  }, [])

  if (!pass) return <PageLoader />
  return (
    <div className="mx-auto max-w-md">
      <PageHeader title="Mi pase" subtitle="Muéstralo en recepción para registrar tu entrada." />
      <div className={pass.is_vip ? 'rounded-hero bg-gradient-to-br from-amber-200 via-amber-400 to-amber-600 p-[2px]' : ''}>
        <div className="relative overflow-hidden rounded-hero bg-ink-900 p-6 ring-1 ring-white/[0.06]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm text-ink-400">{pass.gym}{pass.branch && ` · ${pass.branch}`}</p>
              <p className="mt-1 font-display text-[34px] font-bold leading-none text-white">{pass.name}</p>
              <p className="mt-1 text-sm text-ink-400">Socio {pass.code}</p>
            </div>
            {pass.is_vip && <span className="flex items-center gap-1 rounded-full bg-amber-400 px-3 py-1 text-xs font-bold text-ink-950"><Crown className="h-3.5 w-3.5" />VIP</span>}
          </div>
          <div className="mt-6 grid place-items-center rounded-[22px] bg-chalk p-4">
            <canvas ref={canvas} aria-label="Código QR de entrada" className="h-auto max-w-full" />
          </div>
          <div className="mt-5 flex items-center justify-between text-sm">
            <span className="flex items-center gap-2 text-ink-300"><ShieldCheck className="h-4 w-4 text-emerald-300" />{pass.plan ? `${pass.plan}, hasta el ${shortDate(pass.valid_until)}` : 'Sin membresía activa'}</span>
            <button onClick={load} className="flex items-center gap-1.5 text-ink-400 hover:text-white"><RefreshCw className="h-3.5 w-3.5" /><span className="num text-base">{left}</span> s</button>
          </div>
        </div>
      </div>
      <p className="mt-4 text-center text-xs text-ink-500">El código cambia cada minuto. Si no tienes internet, da tu número de socio en recepción.</p>
    </div>
  )
}
