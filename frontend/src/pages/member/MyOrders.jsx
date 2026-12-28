import { useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { FileText, Receipt, ShoppingBag, Star } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { date, money } from '../../lib/format'
import { Badge, Button, Card, ConfirmModal, Empty, PageHeader, Skeleton } from '../../components/ui'
import { RateModal, Stars } from '../../components/Stars'

const TONE = { paid: 'green', pending: 'amber', cancelled: 'gray' }

export default function MyOrders() {
  const { data, reload } = useApi('/store/orders/')
  const [cancelling, setCancelling] = useState(null)
  const [rating, setRating] = useState(null)
  const { data: mine, reload: reloadMine } = useApi('/ratings/mine/')
  const myRating = (id) => (mine || []).find((r) => r.target === 'product' && r.target_id === id)
  const cancel = async () => {
    try { await api.post(`/store/orders/${cancelling.id}/cancel/`); toast.success('Pedido anulado'); setCancelling(null); reload() } catch (e) { toast.error(errorMessage(e)) }
  }
  return (
    <div className="space-y-5">
      <PageHeader title="Mis compras" subtitle="Pedidos de la tienda y sus facturas." actions={<Link to="/catalogo"><Button variant="secondary" icon={ShoppingBag}>Ir a la tienda</Button></Link>} />
      {!data ? <Skeleton className="h-72" /> : data.results.length === 0 ? <Empty icon={Receipt} title="Aún no compras nada" text="Lo que reserves en la tienda aparece aquí." /> : (
        <div className="space-y-3">
          {data.results.map((o) => (
            <Card key={o.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-white">Pedido {o.number}</p>
                  <p className="text-xs text-ink-500">{date(o.created_at)} · {o.branch_name}</p>
                </div>
                <Badge tone={TONE[o.status]} dot>{o.status === 'pending' ? 'Por retirar y pagar' : o.status_display}</Badge>
              </div>
              <ul className="mt-3 space-y-1.5 text-sm text-ink-300">{o.items.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-2">
                  <span className="min-w-0 flex-1 truncate">{i.quantity} × {i.name}</span>
                  {o.status === 'paid' && (myRating(i.product) ? <button onClick={() => setRating({ id: i.product, name: i.name })}><Stars value={myRating(i.product).stars} /></button>
                    : <button className="flex items-center gap-1 text-xs font-semibold text-amber-300" onClick={() => setRating({ id: i.product, name: i.name })}><Star className="h-3.5 w-3.5" />Calificar</button>)}
                  <span>{money(i.total)}</span>
                </li>
              ))}</ul>
              {o.discount_reason && <p className="mt-2 text-xs text-amber-300">{o.discount_reason}: −{money(o.discount)}</p>}
              <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                <span className="num text-2xl text-white">{money(o.total)}</span>
                <div className="flex gap-2">
                  {o.invoice && o.invoice.status !== 'voided' && <Link to={`/facturas/${o.invoice.id}`}><Button size="sm" variant="secondary" icon={FileText}>Factura</Button></Link>}
                  {o.status === 'pending' && <Button size="sm" variant="ghost" onClick={() => setCancelling(o)}>Anular</Button>}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
      <RateModal open={!!rating} onClose={() => setRating(null)} target="product" targetId={rating?.id} name={rating?.name} current={rating && myRating(rating.id)} onDone={reloadMine} />
      <ConfirmModal open={!!cancelling} onClose={() => setCancelling(null)} onConfirm={cancel} danger title={`¿Anular el pedido ${cancelling?.number}?`} confirmLabel="Anular pedido" text="Los productos vuelven a estar disponibles para otros socios." />
    </div>
  )
}
