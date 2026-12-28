import { CreditCard, Receipt } from 'lucide-react'
import { useApi } from '../../lib/useApi'
import { date, money, PAYMENT_STATUS } from '../../lib/format'
import { useMembership } from '../../store/session'
import { Badge, Card, CardHeader, Empty, PageHeader, Progress } from '../../components/ui'

export default function MyMembership() {
  const membership = useMembership()
  const currency = membership.gym.currency
  const { data: subs } = useApi('/subscriptions/')
  const { data: payments } = useApi('/payments/')
  const { data: plans } = useApi('/plans/')
  const current = subs?.results.find((s) => s.is_current) || subs?.results[0]
  return (
    <div className="space-y-6">
      <PageHeader title="Mi membresía" subtitle={`Tu código de socio es #${membership.code}. Dilo en recepción para entrar.`} />
      {current ? (
        <Card className="relative overflow-hidden">
          <div className="glow-brand absolute inset-0" />
          <div className="relative">
            <div className="flex flex-wrap items-center gap-2"><Badge tone={current.days_left < 0 ? 'red' : current.days_left <= 7 ? 'amber' : 'green'} dot>{current.days_left < 0 ? 'Vencida' : current.status === 'frozen' ? 'Congelada' : 'Activa'}</Badge><Badge tone={PAYMENT_STATUS[current.payment_status].tone}>{PAYMENT_STATUS[current.payment_status].label}</Badge></div>
            <p className="mt-3 font-display text-3xl font-semibold text-white">{current.plan.name}</p>
            <p className="text-ink-400">{date(current.start_date)} → {date(current.end_date)}</p>
            <Progress className="mt-4" value={Math.max(0, current.plan.duration_days - Math.max(0, current.days_left))} max={current.plan.duration_days} tone={current.days_left <= 7 ? 'amber' : 'brand'} />
            <p className="mt-2 text-sm text-ink-300">{current.days_left >= 0 ? `Te quedan ${current.days_left} días` : `Venció hace ${-current.days_left} días`}{current.visits_limit ? ` · ${current.visits_used} de ${current.visits_limit} visitas usadas` : ''}</p>
            {Number(current.balance) > 0 && <p className="mt-2 text-sm text-amber-300">Saldo pendiente: {money(current.balance, currency)}</p>}
          </div>
        </Card>
      ) : <Empty icon={CreditCard} title="No tienes una membresía" text="Acércate a recepción para elegir tu plan." />}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Planes del gimnasio" icon={CreditCard} />
          <ul className="divide-y divide-ink-800">
            {(plans || []).map((p) => (
              <li key={p.id} className="flex items-center justify-between py-3">
                <span><span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ background: p.color }} /><span className="font-medium text-white">{p.name}</span><span className="block pl-4 text-xs text-ink-500">{p.duration_days} días{p.visits_limit ? ` · ${p.visits_limit} visitas` : ''}</span></span>
                <span className="font-semibold text-white">{money(p.price, currency)}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader title="Mis pagos" icon={Receipt} />
          {payments?.results.length ? (
            <ul className="divide-y divide-ink-800">
              {payments.results.map((p) => (
                <li key={p.id} className="flex items-center justify-between py-3 text-sm">
                  <span className="text-ink-200">{date(p.paid_on)} · {p.plan_name || 'Pago'}</span>
                  <span className="flex items-center gap-2"><Badge>{p.method_display}</Badge><span className="font-semibold text-white">{money(p.amount, currency)}</span></span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-ink-400">Sin pagos registrados.</p>}
        </Card>
      </div>
    </div>
  )
}
