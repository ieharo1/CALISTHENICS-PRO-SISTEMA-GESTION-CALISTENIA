import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Crown, Minus, Plus, ShoppingBag, ShoppingCart, Store as StoreIcon, X } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { useApi, useDebounced } from '../../lib/useApi'
import { cx, money } from '../../lib/format'
import { useCart } from '../../lib/cart'
import { useMembership } from '../../store/session'
import { Button, Empty, Field, PageHeader, SearchBox, Select, Skeleton } from '../../components/ui'
import ProductTile, { CATEGORIES } from '../../components/ProductTile'
import { Stars } from '../../components/Stars'

const NO_ITEMS = []

function CartSheet({ open, onClose, gymId }) {
  const navigate = useNavigate()
  const m = useMembership()
  const items = useCart((s) => s.carts[gymId] || NO_ITEMS)
  const { setQty, clear } = useCart()
  const [quote, setQuote] = useState(null)
  const [branch, setBranch] = useState(m?.home_branch?.id || m?.branches?.[0]?.id || '')
  const [saving, setSaving] = useState(false)
  const { data: branches } = useApi(open ? '/gym/branches/' : null)
  const payload = useMemo(() => ({ items: items.map((l) => ({ product: l.id, quantity: l.quantity })) }), [items])
  const key = JSON.stringify(payload)
  useEffect(() => {
    if (!open || !items.length) { setQuote(null); return }
    api.post('/store/orders/quote/', payload).then((r) => setQuote(r.data)).catch(() => setQuote(null))
  }, [open, key])
  if (!open) return null
  const reserve = async () => {
    setSaving(true)
    try {
      const { data } = await api.post('/store/orders/', { ...payload, branch_id: branch || null })
      clear(gymId)
      onClose()
      toast.success(`Pedido ${data.number} reservado. Lo pagas y retiras en ${data.branch_name}.`)
      navigate('/mis-compras')
    } catch (e) { toast.error(errorMessage(e)) } finally { setSaving(false) }
  }
  const activeBranches = (branches || []).filter((b) => b.is_active)
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <aside className="relative flex h-full w-full max-w-md animate-fade-up flex-col border-l border-white/[0.08] bg-ink-900">
        <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-4">
          <h2 className="font-display text-2xl font-bold text-white">Tu carrito</h2>
          <button aria-label="Cerrar" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-xl text-ink-400 hover:bg-white/[0.06] hover:text-white"><X className="h-5 w-5" /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? <Empty icon={ShoppingCart} title="Tu carrito está vacío" text="Agrega productos del catálogo." /> : (
            <ul className="divide-y divide-white/[0.06]">
              {items.map((l) => (
                <li key={l.id} className="flex items-center gap-3 py-3">
                  <ProductTile product={l} size="sm" />
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-white">{l.name}</p><p className="text-xs text-ink-500">{money(l.price)} c/u</p></div>
                  <div className="flex items-center gap-1 rounded-xl bg-white/[0.05] p-1">
                    <button aria-label="Quitar uno" className="grid h-8 w-8 place-items-center rounded-lg hover:bg-white/10" onClick={() => setQty(gymId, l.id, l.quantity - 1)}><Minus className="h-4 w-4" /></button>
                    <span className="num w-6 text-center text-lg">{l.quantity}</span>
                    <button aria-label="Agregar uno" className="grid h-8 w-8 place-items-center rounded-lg hover:bg-white/10" onClick={() => setQty(gymId, l.id, l.quantity + 1)}><Plus className="h-4 w-4" /></button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        {items.length > 0 && (
          <div className="space-y-4 border-t border-white/[0.06] px-5 py-5">
            {activeBranches.length > 1 && (
              <Field label="Retiras en"><Select value={branch} onChange={(e) => setBranch(e.target.value)}>{activeBranches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
            )}
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between text-ink-400"><dt>Subtotal</dt><dd>{money(quote?.subtotal ?? 0)}</dd></div>
              {Number(quote?.discount) > 0 && <div className="flex justify-between text-amber-300"><dt className="flex items-center gap-1.5"><Crown className="h-3.5 w-3.5" />{quote.discount_reason}</dt><dd>−{money(quote.discount)}</dd></div>}
              <div className="flex justify-between text-ink-400"><dt>IVA</dt><dd>{money(quote?.tax ?? 0)}</dd></div>
              <div className="flex items-end justify-between pt-1"><dt className="font-semibold text-white">Total</dt><dd className="num text-3xl text-white">{money(quote?.total ?? 0)}</dd></div>
            </dl>
            <Button size="lg" className="w-full" loading={saving} onClick={reserve}>Reservar pedido</Button>
            <p className="text-center text-xs text-ink-500">No pagas nada en la app. Lo pagas y retiras en recepción.</p>
          </div>
        )}
      </aside>
    </div>
  )
}

export default function Shop() {
  const m = useMembership()
  const gymId = m?.gym.id
  const [category, setCategory] = useState('')
  const [search, setSearch] = useState('')
  const ds = useDebounced(search)
  const { data } = useApi('/store/products/', { category: category || undefined, search: ds || undefined, page_size: 100 })
  const { data: vip } = useApi('/vip/')
  const items = useCart((s) => s.carts[gymId] || NO_ITEMS)
  const add = useCart((s) => s.add)
  const [open, setOpen] = useState(false)
  const count = items.reduce((a, l) => a + l.quantity, 0)

  return (
    <div className="space-y-5">
      <PageHeader title="Tienda" subtitle="Reserva desde aquí y retira en recepción." actions={
        <Button variant="secondary" icon={ShoppingCart} onClick={() => setOpen(true)}>Carrito{count ? ` (${count})` : ''}</Button>
      } />
      {vip?.is_vip && vip.store_discount > 0 && (
        <div className="flex items-center gap-3 rounded-2xl bg-gradient-to-r from-amber-300/20 to-amber-500/5 px-4 py-3 text-sm text-amber-100 ring-1 ring-amber-300/25">
          <Crown className="h-5 w-5 text-amber-300" /> Como socio VIP tienes {vip.store_discount} % de descuento en todo.
        </div>
      )}
      <div className="space-y-3">
        <SearchBox value={search} onChange={setSearch} placeholder="Buscar en la tienda" />
        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          {[['', 'Todo'], ...Object.entries(CATEGORIES).map(([k, v]) => [k, v.label])].map(([k, label]) => (
            <button key={k} onClick={() => setCategory(k)} className={cx('shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold transition', category === k ? 'bg-ink-100 text-ink-950' : 'bg-white/[0.05] text-ink-400')}>{label}</button>
          ))}
        </div>
      </div>
      {!data ? <Skeleton className="h-96" /> : data.results.length === 0 ? <Empty icon={StoreIcon} title="No hay productos aquí" text="Prueba con otra categoría." /> : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {data.results.map((p) => {
            const out = p.stock !== null && p.stock <= 0
            return (
              <div key={p.id} className="card flex flex-col gap-3 p-3">
                <div className="relative">
                  <ProductTile product={p} size="lg" />
                  {p.vip_only && <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-ink-950"><Crown className="h-3 w-3" />VIP</span>}
                </div>
                <div className="min-w-0 px-1">
                  <p className="line-clamp-2 text-[13px] font-semibold leading-snug text-white">{p.name}</p>
                  <p className="text-xs text-ink-500">{p.brand || p.category_display}</p>
                  {p.rating?.avg && <Stars value={p.rating.avg} count={p.rating.count} className="mt-1" />}
                </div>
                <div className="mt-auto flex items-center justify-between gap-2 px-1">
                  <span className="num text-xl text-white">{money(p.price_with_tax)}</span>
                  <button disabled={out} onClick={() => { add(gymId, p); toast.success(`${p.name} en tu carrito`) }} aria-label={`Agregar ${p.name}`}
                    className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-white transition hover:brightness-110 disabled:bg-white/[0.06] disabled:text-ink-600"><Plus className="h-4 w-4" /></button>
                </div>
                {out && <p className="px-1 text-[11px] text-red-300">Agotado por ahora</p>}
              </div>
            )
          })}
        </div>
      )}
      {count > 0 && (
        <button onClick={() => setOpen(true)} className="fixed inset-x-4 bottom-24 z-30 flex items-center justify-between rounded-2xl bg-brand px-5 py-3.5 font-semibold text-white shadow-glow lg:hidden">
          <span className="flex items-center gap-2"><ShoppingBag className="h-5 w-5" />Ver carrito ({count})</span>
          <span className="num text-xl">{money(items.reduce((a, l) => a + Number(l.price) * l.quantity, 0))}</span>
        </button>
      )}
      <CartSheet open={open} onClose={() => setOpen(false)} gymId={gymId} />
    </div>
  )
}
