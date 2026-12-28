import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { AlertOctagon, CheckCircle2, LogIn, ScanLine, ShieldAlert } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { useApi, useDebounced } from '../../lib/useApi'
import { MEMBER_STATUS, time } from '../../lib/format'
import { useRole } from '../../store/session'
import { Avatar, Badge, Button, Card, CardHeader, Empty, PageHeader } from '../../components/ui'
import SellMembership from '../../components/SellMembership'

export default function FrontDesk() {
  const { isManager } = useRole()
  const [query, setQuery] = useState('')
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [selling, setSelling] = useState(null)
  const input = useRef(null)
  const q = useDebounced(query, 250)
  const isCode = /^\d+$/.test(query.trim())
  const { data: matches } = useApi(q && !/^\d+$/.test(q) ? '/gym/members/' : null, { search: q, page_size: 6 })
  const { data: today, reload } = useApi('/checkins/today/')

  useEffect(() => input.current?.focus(), [])

  const checkIn = async (payload, force = false) => {
    setBusy(true)
    try {
      const { data } = await api.post('/checkins/', { ...payload, force })
      setResult({ ok: true, data })
      toast.success(`Entrada de ${data.member.name}`)
      setQuery('')
      reload()
    } catch (e) {
      const body = e.response?.data
      if (e.response?.status === 409) setResult({ ok: false, message: body.message, reason: body.reason, member: body.member, payload })
      else toast.error(errorMessage(e))
    } finally {
      setBusy(false)
      input.current?.focus()
    }
  }

  const submit = (e) => {
    e.preventDefault()
    if (isCode) checkIn({ code: query.trim() })
    else if (matches?.results.length === 1) checkIn({ member_id: matches.results[0].id })
  }

  return (
    <div>
      <PageHeader title="Recepción" subtitle="Escribe el código del socio o busca por nombre. El sistema revisa su membresía al instante." />
      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-6">
          <Card className="relative overflow-hidden">
            <div className="glow-brand absolute inset-0" />
            <form onSubmit={submit} className="relative">
              <label className="label">Código o nombre</label>
              <div className="flex gap-3">
                <div className="relative flex-1">
                  <ScanLine className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-brand" />
                  <input ref={input} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Ej. 1024 o Valeria"
                    className="input h-14 pl-12 font-display text-xl tracking-wide" />
                </div>
                <Button type="submit" size="lg" className="h-14" icon={LogIn} loading={busy} disabled={!query.trim()}>Registrar</Button>
              </div>
            </form>
            {!isCode && matches?.results.length > 0 && (
              <ul className="relative mt-3 divide-y divide-ink-800 rounded-xl border border-ink-800 bg-ink-900">
                {matches.results.map((m) => {
                  const st = MEMBER_STATUS[m.membership_status]
                  return (
                    <li key={m.id} className="flex items-center gap-3 px-3 py-2.5">
                      <Avatar name={m.user.full_name} initials={m.user.initials} size="sm" />
                      <span className="flex-1"><span className="block text-sm font-medium text-white">{m.user.full_name}</span><span className="font-mono text-xs text-ink-500">#{m.code}</span></span>
                      <Badge tone={st.tone}>{st.label}</Badge>
                      <Button size="sm" onClick={() => checkIn({ member_id: m.id })}>Entrada</Button>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>

          {result && (
            <Card className={result.ok ? 'border-emerald-500/40 bg-emerald-500/5' : 'border-red-500/40 bg-red-500/5'}>
              {result.ok ? (
                <div className="flex items-center gap-4">
                  <CheckCircle2 className="h-12 w-12 shrink-0 text-emerald-400" />
                  <div className="flex-1">
                    <p className="font-display text-2xl font-semibold text-white">{result.data.member.name}</p>
                    <p className="text-sm text-emerald-200">
                      Puede pasar{result.data.subscription ? ` · ${result.data.subscription.plan.name}, ${result.data.subscription.days_left} días restantes` : ''}
                      {result.data.subscription?.visits_limit ? ` · visita ${result.data.subscription.visits_used} de ${result.data.subscription.visits_limit}` : ''}
                    </p>
                    {result.data.repeated_today && <p className="mt-1 text-xs text-amber-300">Ya había entrado hoy.</p>}
                  </div>
                  <Link to={`/socios/${result.data.member.id}`}><Button variant="secondary" size="sm">Ver ficha</Button></Link>
                </div>
              ) : (
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                  {result.reason === 'not_found' ? <AlertOctagon className="h-12 w-12 text-red-400" /> : <ShieldAlert className="h-12 w-12 shrink-0 text-red-400" />}
                  <div className="flex-1">
                    <p className="font-display text-2xl font-semibold text-white">{result.member?.name || 'Acceso denegado'}</p>
                    <p className="text-sm text-red-200">{result.message}</p>
                  </div>
                  {isManager && result.member && (
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => setSelling(result.member)}>Vender membresía</Button>
                      <Button size="sm" variant="secondary" onClick={() => checkIn(result.payload, true)}>Dejar pasar</Button>
                    </div>
                  )}
                </div>
              )}
            </Card>
          )}
        </div>

        <Card>
          <CardHeader title="Entradas de hoy" subtitle={`${today?.count ?? 0} personas`} icon={LogIn} />
          {today?.results.length ? (
            <ul className="max-h-[560px] space-y-1 overflow-y-auto pr-1">
              {today.results.map((c) => (
                <li key={c.id}>
                  <Link to={`/socios/${c.member.id}`} className="flex items-center gap-3 rounded-xl p-2 hover:bg-ink-850">
                    <Avatar name={c.member.name} initials={c.member.initials} size="sm" />
                    <span className="flex-1"><span className="block text-sm text-white">{c.member.name}</span><span className="text-xs text-ink-500">{c.source_display}</span></span>
                    <span className="font-mono text-sm text-ink-300">{time(c.checked_in_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <Empty icon={LogIn} title="Todavía nadie ha entrado hoy" />}
        </Card>
      </div>
      {selling && <SellMembership open member={selling} onClose={() => setSelling(null)} onDone={() => { setResult(null); checkIn({ member_id: selling.id }) }} />}
    </div>
  )
}
