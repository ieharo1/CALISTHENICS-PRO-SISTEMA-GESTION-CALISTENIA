import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import jsQR from 'jsqr'
import { Camera, CameraOff, Crown, Delete, LogOut, ScanLine, ShieldAlert } from 'lucide-react'
import api from '../../lib/api'
import { cx } from '../../lib/format'
import { useBranch, useMembership } from '../../store/session'

const RESET_MS = 5000
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1)
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok']

function Clock() {
  const [now, setNow] = useState(new Date())
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000 * 15); return () => clearInterval(t) }, [])
  return (
    <div className="text-right">
      <p className="kpi text-5xl leading-none text-white">{now.toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' })}</p>
      <p className="mt-1 text-sm text-ink-400">{cap(now.toLocaleDateString('es-EC', { weekday: 'long', day: 'numeric', month: 'long' }))}</p>
    </div>
  )
}

function useScanner(onCode, paused) {
  const video = useRef(null)
  const canvas = useRef(null)
  const [state, setState] = useState('idle') // idle | on | denied | none
  const last = useRef({ code: '', at: 0 })
  useEffect(() => {
    let stream, raf, alive = true
    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) { setState('none'); return }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 960 } }, audio: false })
        if (!alive) return
        video.current.srcObject = stream
        await video.current.play()
        setState('on')
        const tick = () => {
          const v = video.current, c = canvas.current
          if (v && c && v.readyState === 4) {
            c.width = v.videoWidth; c.height = v.videoHeight
            const ctx = c.getContext('2d', { willReadFrequently: true })
            ctx.drawImage(v, 0, 0, c.width, c.height)
            const img = ctx.getImageData(0, 0, c.width, c.height)
            const hit = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })
            const now = Date.now()
            if (hit?.data && !paused.current && (hit.data !== last.current.code || now - last.current.at > 8000)) {
              last.current = { code: hit.data, at: now }
              onCode(hit.data)
            }
          }
          raf = requestAnimationFrame(tick)
        }
        raf = requestAnimationFrame(tick)
      } catch (e) {
        setState(e?.name === 'NotAllowedError' ? 'denied' : 'none')
      }
    }
    start()
    return () => { alive = false; cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()) }
  }, [onCode, paused])
  return { video, canvas, state }
}

function Result({ result }) {
  if (!result) return null
  const ok = result.ok
  const first = result.name?.split(' ')[0]
  return (
    <div className={cx('fixed inset-0 z-50 flex animate-fade-up flex-col items-center justify-center px-8 text-center',
      ok ? 'bg-[radial-gradient(circle_at_50%_30%,#16a34a_0%,#052e16_70%)]' : 'bg-[radial-gradient(circle_at_50%_30%,#b91c1c_0%,#2a0808_70%)]')}>
      {ok ? (
        <>
          {result.vip && <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-amber-300 px-4 py-1.5 text-sm font-bold text-ink-950"><Crown className="h-4 w-4" />Socio VIP</p>}
          <p className="font-display text-[clamp(56px,11vw,140px)] font-bold uppercase leading-[0.9] text-white">¡Hola, {first}!</p>
          <p className="mt-6 text-2xl text-green-100">{result.repeated ? 'Ya habías marcado tu entrada hoy. ¡Buen entreno!' : 'Entrada registrada. ¡A darle!'}</p>
          {result.plan && <p className="mt-3 text-lg text-green-200/80">{result.plan} · {result.daysLeft === 0 ? 'vence hoy' : `${result.daysLeft} ${result.daysLeft === 1 ? 'día' : 'días'} de plan`}</p>}
          {result.medals?.length > 0 && <p className="mt-6 rounded-2xl bg-amber-300 px-5 py-3 text-lg font-bold text-ink-950">Nueva medalla: {result.medals.join(', ')}</p>}
          {result.daysLeft !== null && result.daysLeft <= 5 && <p className="mt-6 rounded-2xl bg-black/25 px-5 py-3 text-lg font-semibold text-amber-200">Tu plan vence pronto. Renuévalo en recepción o en la app.</p>}
        </>
      ) : (
        <>
          <ShieldAlert className="mb-6 h-20 w-20 text-red-200" />
          <p className="font-display text-[clamp(44px,8vw,96px)] font-bold uppercase leading-[0.95] text-white">{first ? `${first}, acércate a recepción` : 'No pudimos registrarte'}</p>
          <p className="mt-6 max-w-2xl text-2xl text-red-100">{result.message}</p>
        </>
      )}
    </div>
  )
}

export default function Kiosk() {
  const me = useMembership()
  const { branch } = useBranch()
  const [code, setCode] = useState('')
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const paused = useRef(false)
  const timer = useRef(null)

  const show = (r) => {
    setResult(r); paused.current = true
    clearTimeout(timer.current)
    timer.current = setTimeout(() => { setResult(null); setCode(''); paused.current = false }, RESET_MS)
  }
  const checkIn = useCallback(async (payload) => {
    if (paused.current) return
    paused.current = true; setBusy(true)
    try {
      const { data } = await api.post('/checkins/', payload)
      const sub = data.subscription
      show({ ok: true, name: data.member.name, vip: data.member.is_vip, repeated: data.repeated_today, plan: sub?.plan?.name, daysLeft: sub ? sub.days_left : null, medals: data.achievements || [] })
    } catch (e) {
      const d = e.response?.data || {}
      show({ ok: false, name: d.member?.name, message: d.reason === 'not_found' ? 'No encontramos ese código o cédula. Revisa el número o pregunta en recepción.' : d.message || 'Algo falló. Intenta de nuevo.' })
    } finally { setBusy(false) }
  }, [])
  const onQr = useCallback((text) => checkIn({ qr: text }), [checkIn])
  const { video, canvas, state } = useScanner(onQr, paused)
  useEffect(() => () => clearTimeout(timer.current), [])

  const press = (k) => {
    if (busy) return
    if (k === 'del') setCode((c) => c.slice(0, -1))
    else if (k === 'ok') { if (code.trim()) checkIn({ code: code.trim() }) }
    else setCode((c) => (c.length < 13 ? c + k : c))
  }
  useEffect(() => {
    const onKey = (e) => {
      if (/^\d$/.test(e.key)) press(e.key)
      else if (e.key === 'Backspace') press('del')
      else if (e.key === 'Enter') press('ok')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="flex min-h-screen flex-col bg-ink-950 text-white">
      <header className="flex items-center justify-between gap-6 px-8 pb-4 pt-7 lg:px-12">
        <div>
          <p className="font-display text-4xl font-bold uppercase leading-none tracking-tight text-white">{me?.gym?.name}</p>
          <p className="mt-1 text-sm text-ink-400">{branch ? `Sede ${branch.name}` : 'Entrada'} · Registra tu entrada</p>
        </div>
        <Clock />
      </header>
      <main className="grid flex-1 gap-6 px-8 pb-8 lg:grid-cols-[1.25fr_1fr] lg:px-12">
        <section className="relative flex min-h-[340px] flex-col overflow-hidden rounded-hero bg-ink-900 ring-1 ring-white/[0.06]">
          <video ref={video} playsInline muted className={cx('absolute inset-0 h-full w-full scale-x-[-1] object-cover', state !== 'on' && 'hidden')} />
          <canvas ref={canvas} className="hidden" />
          <div className="relative z-10 flex flex-1 flex-col items-center justify-center p-8 text-center">
            <div className={cx('relative mb-8 aspect-square w-[min(56%,300px)] rounded-[28px]', state === 'on' ? 'ring-4 ring-white/80' : 'border-2 border-dashed border-white/15')}>
              {state === 'on' && <span className="absolute inset-x-6 top-1/2 h-0.5 animate-pulse bg-brand shadow-[0_0_24px_rgb(var(--brand))]" />}
              {state !== 'on' && <div className="flex h-full items-center justify-center">{state === 'idle' ? <Camera className="h-16 w-16 text-ink-600" /> : <CameraOff className="h-16 w-16 text-ink-600" />}</div>}
            </div>
            <p className={cx('font-display text-4xl font-bold uppercase leading-tight', state === 'on' && 'drop-shadow-[0_2px_12px_rgba(0,0,0,.7)]')}>
              {state === 'on' ? 'Muestra el QR de tu app' : 'Escribe tu código o tu cédula'}
            </p>
            <p className={cx('mt-2 max-w-md text-base', state === 'on' ? 'text-white/85 drop-shadow' : 'text-ink-400')}>
              {state === 'on' ? 'Abre Calisthenics Pro, toca «Mi pase» y acércalo a la cámara.'
                : state === 'denied' ? 'La cámara está bloqueada en este navegador. Mientras tanto, usa el teclado.'
                  : state === 'none' ? 'Este equipo no tiene cámara. Usa el teclado de la derecha.' : 'Encendiendo la cámara…'}
            </p>
          </div>
        </section>
        <section className="flex flex-col rounded-hero bg-ink-900 p-6 ring-1 ring-white/[0.06] lg:p-8">
          <p className="text-sm font-medium text-ink-400">Código de socio o cédula</p>
          <div className="mt-3 flex h-20 items-center justify-center rounded-2xl bg-ink-950 ring-1 ring-white/10">
            <span className={cx('kpi text-5xl tracking-[0.12em]', code ? 'text-white' : 'text-ink-700')}>{code || '— — — —'}</span>
          </div>
          <div className="mt-5 grid flex-1 grid-cols-3 gap-3">
            {KEYS.map((k) => (
              <button key={k} onClick={() => press(k)} disabled={busy || (k === 'ok' && !code)}
                aria-label={k === 'del' ? 'Borrar' : k === 'ok' ? 'Entrar' : k}
                className={cx('flex min-h-[72px] items-center justify-center rounded-2xl text-3xl font-bold transition active:scale-[0.97] disabled:opacity-40',
                  k === 'ok' ? 'bg-brand text-ink-950 hover:brightness-110' : k === 'del' ? 'bg-white/[0.05] text-ink-300 hover:bg-white/[0.09]' : 'bg-white/[0.07] text-white hover:bg-white/[0.12]')}>
                {k === 'del' ? <Delete className="h-7 w-7" /> : k === 'ok' ? <span className="font-display text-2xl uppercase">Entrar</span> : <span className="num">{k}</span>}
              </button>
            ))}
          </div>
        </section>
      </main>
      <footer className="flex items-center justify-between px-8 pb-6 text-xs text-ink-600 lg:px-12">
        <span className="flex items-center gap-1.5"><ScanLine className="h-3.5 w-3.5" />Modo kiosko · la pantalla vuelve sola al inicio</span>
        <Link to="/recepcion" className="flex items-center gap-1.5 hover:text-ink-300"><LogOut className="h-3.5 w-3.5" />Salir del kiosko</Link>
      </footer>
      <Result result={result} />
    </div>
  )
}
