import { useState } from 'react'
import toast from 'react-hot-toast'
import { CalendarDays, Check, ChevronLeft, ChevronRight, Clock, Hourglass, MapPin, Star } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { cx, parseDate, shortDate, WEEKDAYS } from '../../lib/format'
import { Badge, Button, Card, Empty, PageHeader, Progress } from '../../components/ui'
import { RateModal, Stars } from '../../components/Stars'

const iso = (d) => d.toLocaleDateString('en-CA')

export default function MyClasses() {
  const [start, setStart] = useState(null)
  const { data, reload } = useApi('/classes/week/', start ? { start } : undefined)
  const [busy, setBusy] = useState(null)
  const [rating, setRating] = useState(null)
  const { data: mine, reload: reloadMine } = useApi('/ratings/mine/')
  const myRating = (target, id) => (mine || []).find((r) => r.target === target && r.target_id === id)
  const today = iso(new Date())
  const shift = (n) => {
    const d = parseDate(data.start)
    d.setDate(d.getDate() + n)
    setStart(iso(d))
  }
  const toggle = async (c) => {
    setBusy(`${c.id}-${c.date}`)
    try {
      if (c.my_booking) {
        await api.delete(`/bookings/${c.my_booking}/`)
        toast.success('Reserva cancelada')
      } else {
        await api.post('/bookings/', { class_id: c.id, date: c.date })
        toast.success(`Reservaste ${c.name}`)
      }
      reload()
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusy(null)
    }
  }
  const waitlist = async (c) => {
    setBusy(`${c.id}-${c.date}`)
    try {
      if (c.my_waitlist) {
        await api.delete(`/waitlist/${c.my_waitlist.id}/`)
        toast.success('Saliste de la lista de espera')
      } else {
        const { data: w } = await api.post('/waitlist/', { class_id: c.id, date: c.date })
        toast.success(w.status === 'promoted' ? `Se liberó un cupo: reservaste ${c.name}` : `Estás en la lista de espera, puesto ${w.position}. Te avisamos si se libera un cupo.`)
      }
      reload()
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusy(null)
    }
  }
  const days = (data?.days || []).filter((d) => d.classes.length)
  return (
    <div>
      <PageHeader title="Clases" subtitle="Reserva tu cupo. Si la clase está llena, anótate en la lista de espera y entras solo cuando alguien cancele." />
      <div className="mb-5 flex items-center gap-2">
        <Button size="sm" variant="secondary" icon={ChevronLeft} onClick={() => shift(-7)} disabled={!data} aria-label="Semana anterior" />
        <Button size="sm" variant="secondary" onClick={() => setStart(null)}>Esta semana</Button>
        <Button size="sm" variant="secondary" icon={ChevronRight} onClick={() => shift(7)} disabled={!data} aria-label="Semana siguiente" />
      </div>
      {days.length ? (
        <div className="space-y-6">
          {days.map((d) => (
            <div key={d.date}>
              <p className="mb-2 text-sm font-semibold text-ink-300">{WEEKDAYS[d.weekday]} <span className="text-ink-500">{shortDate(d.date)}</span>{d.date === today && <span className="ml-2 text-brand">Hoy</span>}</p>
              <div className="grid gap-3 md:grid-cols-2">
                {d.classes.map((c) => {
                  const past = c.date < today
                  const full = c.booked >= c.capacity && !c.my_booking
                  return (
                    <Card key={c.id} className="flex items-center gap-4" style={{ borderLeft: `3px solid ${c.color}` }}>
                      <div className="flex-1">
                        <p className="font-semibold text-white">{c.name}</p>
                        <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-ink-400">
                          <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{c.start_time.slice(0, 5)} · {c.duration_minutes} min</span>
                          {c.room && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{c.room}</span>}
                          {c.trainer && <span>con {c.trainer.name}</span>}
                        </p>
                        <div className="mt-2 flex items-center gap-2"><Progress className="w-24" value={c.booked} max={c.capacity} tone={full ? 'red' : 'brand'} /><span className="text-xs text-ink-500">{full ? (c.waiting ? `Llena · ${c.waiting} en espera` : 'Llena') : `${c.capacity - c.booked} cupos libres`}</span></div>
                      </div>
                      {past && c.my_booking ? (
                        <div className="flex flex-col items-end gap-1.5">
                          {myRating('class', c.id) ? <Stars value={myRating('class', c.id).stars} /> : null}
                          <Button size="sm" variant="secondary" icon={Star} onClick={() => setRating({ target: 'class', id: c.id, name: c.name })}>{myRating('class', c.id) ? 'Cambiar' : 'Calificar'}</Button>
                          {c.trainer && !myRating('trainer', c.trainer.id) && (
                            <button className="text-xs font-semibold text-ink-400 hover:text-white" onClick={() => setRating({ target: 'trainer', id: c.trainer.id, name: c.trainer.name })}>Calificar a {c.trainer.name.split(' ')[0]}</button>
                          )}
                        </div>
                      ) : full && !past ? (
                        c.my_waitlist ? (
                          <div className="flex flex-col items-end gap-1">
                            <Badge tone="amber"><Hourglass className="mr-1 inline h-3 w-3" />En espera · puesto {c.my_waitlist.position}</Badge>
                            <button className="text-xs font-semibold text-ink-400 hover:text-white" disabled={busy === `${c.id}-${c.date}`} onClick={() => waitlist(c)}>Salir de la lista</button>
                          </div>
                        ) : (
                          <Button size="sm" variant="secondary" icon={Hourglass} loading={busy === `${c.id}-${c.date}`} onClick={() => waitlist(c)}>Lista de espera</Button>
                        )
                      ) : (
                        <Button size="sm" variant={c.my_booking ? 'success' : 'secondary'} icon={c.my_booking ? Check : undefined} disabled={past || full} loading={busy === `${c.id}-${c.date}`} onClick={() => toggle(c)}
                          className={cx(c.my_booking && 'min-w-[110px]')}>
                          {past ? 'Pasada' : c.my_booking ? 'Reservada' : full ? 'Llena' : 'Reservar'}
                        </Button>
                      )}
                    </Card>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      ) : <Empty icon={CalendarDays} title="No hay clases esta semana" />}
      <RateModal open={!!rating} onClose={() => setRating(null)} target={rating?.target} targetId={rating?.id} name={rating?.name}
        current={rating && myRating(rating.target, rating.id)} onDone={reloadMine} />
    </div>
  )
}
