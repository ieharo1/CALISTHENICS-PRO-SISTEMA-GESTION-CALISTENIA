import { useEffect, useRef, useState } from 'react'
import { Plus, SkipForward, Timer } from 'lucide-react'
import { seconds } from '../lib/format'

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.connect(g)
    g.connect(ctx.destination)
    o.frequency.value = 880
    g.gain.setValueAtTime(0.15, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6)
    o.start()
    o.stop(ctx.currentTime + 0.6)
  } catch {
    /* sin audio disponible */
  }
}

/** Temporizador de descanso que aparece al completar una serie. */
export default function RestTimer({ duration, startedAt, onDone }) {
  const [extra, setExtra] = useState(0)
  const [now, setNow] = useState(Date.now())
  const done = useRef(false)
  const total = duration + extra
  const left = Math.max(0, total - (now - startedAt) / 1000)

  useEffect(() => {
    done.current = false
    setExtra(0)
  }, [startedAt])
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [])
  useEffect(() => {
    if (left <= 0 && !done.current) {
      done.current = true
      beep()
      navigator.vibrate?.([200, 100, 200])
      onDone()
    }
  }, [left])

  return (
    <div className="relative flex items-center gap-3 overflow-hidden rounded-2xl bg-ink-850 p-3 ring-1 ring-brand/40">
      <div className="absolute inset-y-0 left-0 bg-brand/15 transition-all duration-300" style={{ width: `${(left / total) * 100}%` }} />
      <Timer className="relative h-5 w-5 text-brand" />
      <div className="relative flex-1">
        <span className="num text-[34px] leading-none text-white">{seconds(left)}</span>
        <span className="ml-2 text-xs font-medium text-ink-400">descanso</span>
      </div>
      <button onClick={() => setExtra((e) => e + 15)} className="relative flex items-center gap-1 rounded-xl bg-white/[0.08] px-3 py-2.5 text-xs font-bold text-ink-100 hover:bg-white/[0.12]"><Plus className="h-3.5 w-3.5" />15 s</button>
      <button onClick={onDone} className="relative flex items-center gap-1 rounded-xl bg-brand px-3 py-2.5 text-xs font-bold text-white"><SkipForward className="h-3.5 w-3.5" />Saltar</button>
    </div>
  )
}
