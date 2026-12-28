import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { CheckCircle2, Clock, MapPin, MessageCircle, Phone } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { money, WEEKDAYS } from '../../lib/format'
import { Button, Field, Input, PageLoader, Select } from '../../components/ui'

export default function TrialSignup() {
  const { slug } = useParams()
  const [gym, setGym] = useState(null)
  const [missing, setMissing] = useState(false)
  const [form, setForm] = useState({ first_name: '', last_name: '', phone: '', email: '', goal: '', branch_id: '', website: '' })
  const [errors, setErrors] = useState({})
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(null)
  useEffect(() => {
    api.get(`/public/gyms/${slug}/`).then(({ data }) => setGym(data)).catch(() => setMissing(true))
  }, [slug])
  useEffect(() => { if (gym) document.title = `Clase de prueba gratis · ${gym.name}` }, [gym])
  if (missing) return <div className="flex min-h-screen items-center justify-center bg-ink-950 p-8 text-center text-ink-300">Este gimnasio no existe o ya no está activo.</div>
  if (!gym) return <PageLoader />
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const send = async (e) => {
    e.preventDefault()
    setSending(true); setErrors({})
    try {
      const { data } = await api.post(`/public/gyms/${slug}/`, { ...form, branch_id: form.branch_id || null })
      setDone(data.message)
    } catch (err) { setErrors(err.response?.data?.details || { first_name: [errorMessage(err)] }) } finally { setSending(false) }
  }
  const byDay = WEEKDAYS.map((label, i) => ({ label, items: gym.classes.filter((c) => c.weekday === i) })).filter((d) => d.items.length)
  return (
    <div className="min-h-screen bg-ink-950 text-white" style={{ '--gym': gym.brand_color }}>
      <div className="mx-auto max-w-6xl px-6 pb-16 pt-10 lg:px-10">
        <p className="font-display text-2xl font-bold uppercase tracking-tight" style={{ color: gym.brand_color }}>{gym.name}</p>
        <div className="mt-10 grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:items-start">
          <div>
            <h1 className="font-display text-[clamp(52px,8vw,104px)] font-bold uppercase leading-[0.88] tracking-tight">Tu primera clase va por nuestra cuenta</h1>
            <p className="mt-6 max-w-xl text-lg text-ink-300">Déjanos tus datos y te escribimos para agendarla. Vienes, entrenas con un coach y decides con calma.</p>
            <div className="mt-8 space-y-2 text-sm text-ink-300">
              {gym.address && <p className="flex items-center gap-2"><MapPin className="h-4 w-4 text-ink-500" />{gym.address}{gym.city ? `, ${gym.city}` : ''}</p>}
              {gym.opening_hours && <p className="flex items-center gap-2"><Clock className="h-4 w-4 text-ink-500" />{gym.opening_hours}</p>}
              {gym.phone && <p className="flex items-center gap-2"><Phone className="h-4 w-4 text-ink-500" />{gym.phone}</p>}
            </div>
          </div>
          <div className="rounded-hero bg-ink-900 p-6 ring-1 ring-white/[0.07] sm:p-8">
            {done ? (
              <div className="py-10 text-center">
                <CheckCircle2 className="mx-auto h-14 w-14" style={{ color: gym.brand_color }} />
                <p className="mt-5 font-display text-4xl font-bold uppercase">{done}</p>
                {gym.whatsapp && <a href={`https://wa.me/${gym.whatsapp.replace(/\D/g, '').replace(/^0/, '593')}`} target="_blank" rel="noreferrer" className="mt-6 inline-flex items-center gap-2 font-semibold text-green-400"><MessageCircle className="h-4 w-4" />O escríbenos por WhatsApp</a>}
              </div>
            ) : (
              <form onSubmit={send} className="space-y-4">
                <p className="font-display text-3xl font-bold uppercase">Agenda tu clase gratis</p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Nombre" error={errors.first_name?.[0]}><Input value={form.first_name} onChange={set('first_name')} required /></Field>
                  <Field label="Apellido"><Input value={form.last_name} onChange={set('last_name')} /></Field>
                </div>
                <Field label="Celular o WhatsApp" error={errors.phone?.[0]}><Input value={form.phone} onChange={set('phone')} inputMode="tel" placeholder="099 123 4567" required /></Field>
                <Field label="Correo (opcional)" error={errors.email?.[0]}><Input type="email" value={form.email} onChange={set('email')} /></Field>
                <Field label="¿Qué te gustaría lograr?"><Input value={form.goal} onChange={set('goal')} placeholder="Ej. mi primera dominada" /></Field>
                {gym.branches.length > 1 && <Field label="Sede"><Select value={form.branch_id} onChange={set('branch_id')}><option value="">La que me quede más cerca</option>{gym.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>}
                <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={form.website} onChange={set('website')} />
                <Button type="submit" size="lg" className="w-full" loading={sending} style={{ background: gym.brand_color }}>Quiero mi clase gratis</Button>
                <p className="text-center text-xs text-ink-500">Solo usamos tus datos para contactarte sobre tu clase.</p>
              </form>
            )}
          </div>
        </div>
        {byDay.length > 0 && (
          <section className="mt-16">
            <h2 className="font-display text-3xl font-bold uppercase">Horario de clases</h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {byDay.map((d) => (
                <div key={d.label} className="rounded-2xl bg-ink-900 p-4 ring-1 ring-white/[0.05]">
                  <p className="text-sm font-semibold text-white">{d.label}</p>
                  <ul className="mt-2 space-y-1 text-sm text-ink-300">{d.items.map((c, i) => <li key={i}><span className="num text-ink-500">{c.start_time}</span> {c.name}</li>)}</ul>
                </div>
              ))}
            </div>
          </section>
        )}
        {gym.plans.length > 0 && (
          <section className="mt-14">
            <h2 className="font-display text-3xl font-bold uppercase">Planes</h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {gym.plans.map((p) => (
                <div key={p.name} className="rounded-2xl bg-ink-900 p-5 ring-1 ring-white/[0.05]">
                  <p className="font-semibold text-white">{p.name}</p>
                  <p className="kpi mt-2 text-3xl">{money(p.price)}</p>
                  <p className="text-xs text-ink-500">{p.duration_days} días{p.is_vip ? ' · VIP' : ''}</p>
                </div>
              ))}
            </div>
          </section>
        )}
        <p className="mt-16 text-center text-xs text-ink-600">Funciona con Calisthenics Pro</p>
      </div>
    </div>
  )
}
