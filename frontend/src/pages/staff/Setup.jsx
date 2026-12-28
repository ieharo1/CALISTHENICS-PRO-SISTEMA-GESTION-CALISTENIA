import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { ArrowRight, Check, Copy, FileSpreadsheet, Rocket } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { cx } from '../../lib/format'
import { useMembership } from '../../store/session'
import { Button, Card, Field, Input, PageHeader, Skeleton } from '../../components/ui'

const COLORS = ['#F97316', '#EF4444', '#22C55E', '#3B82F6', '#A855F7', '#EAB308', '#14B8A6', '#EC4899']

function Ring({ done, total }) {
  const r = 46, c = 2 * Math.PI * r
  return (
    <svg viewBox="0 0 110 110" className="h-28 w-28 -rotate-90" aria-label={`${done} de ${total} pasos`}>
      <circle cx="55" cy="55" r={r} fill="none" stroke="rgba(255,255,255,.07)" strokeWidth="10" />
      <circle cx="55" cy="55" r={r} fill="none" stroke="rgb(var(--brand))" strokeWidth="10" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - done / total)} style={{ transition: 'stroke-dashoffset .6s ease' }} />
    </svg>
  )
}

function ProfileStep({ onSaved }) {
  const { data: gym } = useApi('/gym/settings/')
  const [form, setForm] = useState(null)
  const [saving, setSaving] = useState(false)
  useEffect(() => { if (gym) setForm({ phone: gym.phone, whatsapp: gym.whatsapp, address: gym.address, city: gym.city, opening_hours: gym.opening_hours, brand_color: gym.brand_color }) }, [gym])
  if (!form) return <Skeleton className="h-40" />
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const save = async () => {
    setSaving(true)
    try { await api.patch('/gym/settings/', form); toast.success('Datos guardados'); onSaved() } catch (e) { toast.error(errorMessage(e)) } finally { setSaving(false) }
  }
  return (
    <div className="mt-4 grid gap-4 sm:grid-cols-2">
      <Field label="Teléfono"><Input value={form.phone} onChange={set('phone')} placeholder="02 600 1234" /></Field>
      <Field label="WhatsApp"><Input value={form.whatsapp} onChange={set('whatsapp')} placeholder="099 123 4567" /></Field>
      <Field label="Dirección"><Input value={form.address} onChange={set('address')} /></Field>
      <Field label="Ciudad"><Input value={form.city} onChange={set('city')} /></Field>
      <Field label="Horario de atención" className="sm:col-span-2"><Input value={form.opening_hours} onChange={set('opening_hours')} placeholder="Lun a Vie 6:00–22:00 · Sáb 8:00–14:00" /></Field>
      <Field label="Color de tu marca" className="sm:col-span-2">
        <div className="flex flex-wrap gap-2.5 pt-1">{COLORS.map((c) => <button key={c} aria-label={`Color ${c}`} onClick={() => setForm({ ...form, brand_color: c })} className={cx('h-9 w-9 rounded-full ring-offset-2 ring-offset-ink-900 transition', form.brand_color === c && 'ring-2 ring-white')} style={{ background: c }} />)}</div>
      </Field>
      <div className="sm:col-span-2"><Button icon={Check} loading={saving} onClick={save}>Guardar datos</Button></div>
    </div>
  )
}

export default function Setup() {
  const navigate = useNavigate()
  const me = useMembership()
  const { data, reload, setData } = useApi('/gym/setup/')
  const [open, setOpen] = useState(null)
  useEffect(() => { if (data && open === null) setOpen(data.steps.find((s) => !s.done)?.key || '') }, [data, open])
  if (!data) return <div><PageHeader title="Primeros pasos" /><Skeleton className="h-96" /></div>
  const finish = async () => {
    try { const { data: d } = await api.post('/gym/setup/', {}); setData(d); navigate('/panel') } catch (e) { toast.error(errorMessage(e)) }
  }
  const copyCode = async () => {
    try { await navigator.clipboard.writeText(data.join_code); toast.success('Código copiado') } catch { toast(data.join_code) }
  }
  const complete = data.done === data.total
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Primeros pasos" subtitle={`Deja ${me?.gym?.name || 'tu gimnasio'} listo para atender y vender. Puedes hacerlo en el orden que quieras.`} />
      <Card className="mb-5 flex items-center gap-6 p-6" pad={false}>
        <div className="relative"><Ring done={data.done} total={data.total} /><span className="kpi absolute inset-0 grid place-items-center text-3xl">{data.done}/{data.total}</span></div>
        <div className="flex-1">
          <p className="font-display text-3xl font-bold uppercase leading-none text-white">{complete ? '¡Todo listo!' : data.done >= data.total - 2 ? 'Ya casi' : 'Vamos paso a paso'}</p>
          <p className="mt-2 text-sm text-ink-400">{complete ? 'Tu gimnasio ya tiene todo para empezar. Estos pasos ya no aparecerán en el panel.' : `Te faltan ${data.total - data.done} ${data.total - data.done === 1 ? 'paso' : 'pasos'}. Cuando termines, ya puedes recibir socios y vender.`}</p>
        </div>
        {complete && <Button icon={Rocket} onClick={finish}>Ir al panel</Button>}
      </Card>
      <ol className="space-y-3">
        {data.steps.map((s, i) => (
          <li key={s.key}>
            <Card className={cx('transition', open === s.key && 'ring-1 ring-brand/40')} pad={false}>
              <button onClick={() => setOpen(open === s.key ? '' : s.key)} className="flex w-full items-center gap-4 px-5 py-4 text-left">
                <span className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-bold', s.done ? 'bg-emerald-500 text-ink-950' : 'bg-white/[0.06] text-ink-300')}>{s.done ? <Check className="h-4 w-4" strokeWidth={3} /> : i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className={cx('block font-semibold', s.done ? 'text-ink-400 line-through decoration-ink-600' : 'text-white')}>{s.title}</span>
                  <span className="block text-sm text-ink-500">{s.description}</span>
                </span>
              </button>
              {open === s.key && (
                <div className="border-t border-white/[0.05] px-5 pb-5">
                  {s.key === 'profile' ? <ProfileStep onSaved={reload} />
                    : s.key === 'members' ? (
                      <div className="mt-4 flex flex-wrap items-center gap-3">
                        <Link to="/socios"><Button icon={FileSpreadsheet}>Importar desde Excel</Button></Link>
                        <Button variant="secondary" icon={Copy} onClick={copyCode}>Copiar código {data.join_code}</Button>
                        <p className="w-full text-xs text-ink-500">Con el código, cada socio se registra solo desde la app.</p>
                      </div>
                    ) : <div className="mt-4"><Link to={s.to}><Button variant={s.done ? 'secondary' : 'primary'} icon={ArrowRight}>{s.done ? 'Revisar' : 'Ir ahora'}</Button></Link></div>}
                </div>
              )}
            </Card>
          </li>
        ))}
      </ol>
      {!complete && <div className="mt-6 text-center"><button onClick={finish} className="text-sm font-semibold text-ink-500 hover:text-white">Lo termino después, ocultar del panel</button></div>}
    </div>
  )
}
