import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { AlertOctagon, CheckCircle2, Crown, LogIn, MonitorSmartphone, QrCode, ScanLine, ShieldAlert, Ticket } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { useApi, useDebounced } from '../../lib/useApi'
import { MEMBER_STATUS, time } from '../../lib/format'
import { useBranch, useCan } from '../../store/session'
import QrScanner from '../../components/QrScanner'
import { Avatar, Badge, Button, Card, CardHeader, Empty, PageHeader } from '../../components/ui'
import SellMembership from '../../components/SellMembership'

export default function FrontDesk() {
  const navigate = useNavigate()
  const can = useCan()
  const { branch, branches } = useBranch()
  const deskBranch = branch || branches.find((b) => b.is_main) || branches[0]
  const [scanning, setScanning] = useState(false)
  const [query, setQuery] = useState('')
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [selling, setSelling] = useState(null)
  const input = useRef(null)
  const q = useDebounced(query, 250)
  const isCode = /^\d+$/.test(query.trim())
  const isQr = query.trim().includes(':')
  const isGuest = /^inv-/i.test(query.trim())
  const { data: matches } = useApi(q && !/^\d+$/.test(q) && !q.includes(':') && !/^inv-/i.test(q) ? '/gym/members/' : null, { search: q, page_size: 6 })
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
      if (e.response?.status === 400 && body?.reason === 'bad_qr') setResult({ ok: false, message: body.message, reason: 'bad_qr' })
      else if (e.response?.status === 409) setResult({ ok: false, message: body.message, reason: body.reason, member: body.member, payload })
      else toast.error(errorMessage(e))
    } finally {
      setBusy(false)
      input.current?.focus()
    }
  }

  const redeemGuest = async (code) => {
    setBusy(true)
    try {
      const { data } = await api.post('/guest-passes/redeem/', { code })
      setResult({ ok: true, guest: data })
      toast.success(`Pasa ${data.guest}, invitado de ${data.host}`)
      setQuery('')
    } catch (e) {
      const body = e.response?.data
      if (body && 'allowed' in body) setResult({ ok: false, message: body.reason, guest: body, member: null })
      else toast.error(errorMessage(e))
    } finally {
      setBusy(false)
      input.current?.focus()
    }
  }

  const submit = (e) => {
    e.preventDefault()
    if (isGuest) redeemGuest(query.trim())
    else if (isQr) checkIn({ qr: query.trim() })
    else if (isCode) checkIn({ code: query.trim() })
    else if (matches?.results.length === 1) checkIn({ member_id: matches.results[0].id })
  }

  return (
    <div>
      <PageHeader title="Recepción" subtitle={`${deskBranch ? `${deskBranch.name}. ` : ''}Escanea el pase, escribe el código o busca por nombre. El sistema revisa la membresía al instante.`}
        actions={<><Button size="lg" variant="secondary" icon={MonitorSmartphone} onClick={() => navigate('/kiosko')}>Modo kiosko</Button><Button size="lg" icon={QrCode} onClick={() => setScanning(true)}>Escanear pase</Button></>} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-6">
          <Card className="relative overflow-hidden">
            <div className="glow-brand absolute inset-0" />
            <form onSubmit={submit} className="relative">
              <label className="label">Código o nombre</label>
              <div className="flex gap-3">
                <div className="relative flex-1">
                  <ScanLine className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-brand" />
                  <input ref={input} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Ej. 1024, Valeria o INV-7KQ2MP"
                    className="input h-14 pl-12 text-lg" />
                </div>
                <Button type="submit" size="lg" className="h-14" icon={LogIn} loading={busy} disabled={!query.trim()}>Registrar</Button>
              </div>
            </form>
            {!isCode && matches?.results.length > 0 && (
              <ul className="relative mt-3 divide-y divide-white/[0.05] rounded-xl bg-ink-950/40 ring-1 ring-white/[0.06]">
                {matches.results.map((m) => {
                  const st = MEMBER_STATUS[m.membership_status]
                  return (
                    <li key={m.id} className="flex items-center gap-3 px-3 py-2.5">
                      <Avatar name={m.user.full_name} initials={m.user.initials} size="sm" />
                      <span className="flex-1"><span className="block text-sm font-medium text-white">{m.user.full_name}</span><span className="text-xs text-ink-500">Socio {m.code}{m.home_branch ? ` · ${m.home_branch.name}` : ''}</span></span>
                      <Badge tone={st.tone}>{st.label}</Badge>
                      <Button size="sm" onClick={() => checkIn({ member_id: m.id })}>Entrada</Button>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>

          {result && (
            <Card className={result.ok ? '!border-emerald-500/40 bg-emerald-500/[0.06]' : '!border-red-500/40 bg-red-500/[0.06]'}>
              {result.ok && result.guest ? (
                <div className="flex items-center gap-4">
                  <Ticket className="h-12 w-12 shrink-0 text-emerald-400" />
                  <div className="flex-1">
                    <p className="font-display text-[32px] font-bold leading-none text-white">{result.guest.guest}</p>
                    <p className="text-sm text-emerald-200">Puede pasar como invitado de {result.guest.host} (pase VIP {result.guest.code})</p>
                  </div>
                </div>
              ) : result.ok ? (
                <div className="flex items-center gap-4">
                  <CheckCircle2 className="h-12 w-12 shrink-0 text-emerald-400" />
                  <div className="flex-1">
                    <p className="flex items-center gap-2 font-display text-[32px] font-bold leading-none text-white">{result.data.member.name}{result.data.member.is_vip && <span className="flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 font-sans text-xs font-bold text-ink-950"><Crown className="h-3 w-3" />VIP</span>}</p>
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
                    <p className="font-display text-[32px] font-bold leading-none text-white">{result.member?.name || result.guest?.guest || 'Acceso denegado'}</p>
                    <p className="text-sm text-red-200">{result.message}</p>
                  </div>
                  {result.member && (can('memberships.sell') || can('checkin.force')) && (
                    <div className="flex gap-2">
                      {can('memberships.sell') && <Button size="sm" onClick={() => setSelling(result.member)}>Vender membresía</Button>}
                      {can('checkin.force') && <Button size="sm" variant="secondary" onClick={() => checkIn(result.payload, true)}>Dejar pasar</Button>}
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
                  <Link to={`/socios/${c.member.id}`} className="flex items-center gap-3 rounded-xl p-2 hover:bg-white/[0.04]">
                    <Avatar name={c.member.name} initials={c.member.initials} size="sm" />
                    <span className="flex-1"><span className="block text-sm text-white">{c.member.name}</span><span className="text-xs text-ink-500">{c.source_display}{c.branch_name && !branch ? ` · ${c.branch_name}` : ''}{c.forced ? ' · sin membresía' : ''}</span></span>
                    <span className="num text-lg text-ink-100">{time(c.checked_in_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <Empty icon={LogIn} title="Todavía nadie ha entrado hoy" />}
        </Card>
      </div>
      <QrScanner open={scanning} onClose={() => setScanning(false)} onCode={(code) => { setScanning(false); checkIn({ qr: code }) }} />
      {selling && <SellMembership open member={selling} onClose={() => setSelling(null)} onDone={() => { setResult(null); checkIn({ member_id: selling.id }) }} />}
    </div>
  )
}
