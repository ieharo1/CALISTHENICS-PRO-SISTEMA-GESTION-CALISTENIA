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
    <div className="flex items-center gap-3 rounded-2xl border border-brand/40 bg-ink-900/95 p-3 shadow-glow backdrop-blur">
      <Timer className="h-5 w-5 text-brand" />
      <div className="flex-1">
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-2xl font-semibold text-white">{seconds(left)}</span>
          <span className="text-xs text-ink-400">descanso</span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink-700">
          <div className="h-full rounded-full bg-brand transition-all duration-300" style={{ width: `${(left / total) * 100}%` }} />
        </div>
      </div>
      <button onClick={() => setExtra((e) => e + 15)} className="flex items-center gap-1 rounded-xl bg-ink-800 px-3 py-2 text-xs font-semibold text-ink-200 hover:bg-ink-700"><Plus className="h-3.5 w-3.5" />15s</button>
      <button onClick={onDone} className="flex items-center gap-1 rounded-xl bg-brand px-3 py-2 text-xs font-semibold text-white"><SkipForward className="h-3.5 w-3.5" />Saltar</button>
    </div>
  )
}
