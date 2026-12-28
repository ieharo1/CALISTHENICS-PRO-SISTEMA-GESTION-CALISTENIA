import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  AlertTriangle, ArrowLeftRight, Ban, Banknote, CheckCircle2, CreditCard, Crown, FileCheck2, FileText, Minus, PackagePlus,
  Pencil, Plus, Receipt, ShoppingBag, SlidersHorizontal, Trash2, UserRound, X,
} from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { useApi, useDebounced } from '../../lib/useApi'
import { cx, money, shortDate, time, timeAgo } from '../../lib/format'
import { useBranch, useCan } from '../../store/session'
import {
  Badge, Button, Card, CardHeader, ConfirmModal, Empty, Field, IconButton, Input, Modal, PageHeader, Pagination, SearchBox, Select,
  Skeleton, Tabs, Textarea, Toggle,
} from '../../components/ui'
import { BarsChart } from '../../components/charts'
import ProductTile, { CATEGORIES } from '../../components/ProductTile'
import { Stars } from '../../components/Stars'
import InvoiceModal from '../../components/InvoiceModal'

const METHODS = [['cash', 'Efectivo', Banknote], ['transfer', 'Transferencia', ArrowLeftRight], ['card', 'Tarjeta', CreditCard]]
const STATUS_TONE = { paid: 'green', pending: 'amber', cancelled: 'gray' }

function CategoryChips({ value, onChange }) {
  return (
    <div className="no-scrollbar flex gap-2 overflow-x-auto">
      {[['', 'Todo'], ...Object.entries(CATEGORIES).map(([k, v]) => [k, v.label])].map(([k, label]) => (
        <button key={k} onClick={() => onChange(k)} className={cx('shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold transition', value === k ? 'bg-ink-100 text-ink-950' : 'bg-white/[0.05] text-ink-400 hover:text-white')}>{label}</button>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ Vender */
function MemberPicker({ value, onChange }) {
  const [q, setQ] = useState('')
  const dq = useDebounced(q)
  const { data } = useApi(dq.length > 1 ? '/gym/members/' : null, { search: dq, role: 'member', page_size: 6 })
  if (value) {
    return (
      <div className="flex items-center gap-3 rounded-xl bg-white/[0.04] px-3 py-2.5">
        <UserRound className="h-4 w-4 text-ink-400" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-white">{value.name}</p>
          <p className="text-xs text-ink-500">Socio {value.code}{value.is_vip ? ' · VIP' : ''}</p>
        </div>
        {value.is_vip && <Crown className="h-4 w-4 text-amber-300" />}
        <IconButton icon={X} label="Quitar socio" onClick={() => onChange(null)} />
      </div>
    )
  }
  return (
    <div className="relative">
      <SearchBox value={q} onChange={setQ} placeholder="Socio (opcional): nombre o código" />
      {dq.length > 1 && data?.results?.length > 0 && (
        <ul className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-xl border border-white/[0.08] bg-ink-850 shadow-2xl">
          {data.results.map((m) => (
            <li key={m.id}>
              <button className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm hover:bg-white/[0.05]"
                onClick={() => { onChange({ id: m.id, name: `${m.user.first_name} ${m.user.last_name}`, code: m.code, is_vip: m.is_vip }); setQ('') }}>
                <span className="text-white">{m.user.first_name} {m.user.last_name}</span>
                <span className="text-xs text-ink-500">{m.is_vip ? 'VIP · ' : ''}{m.code}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Pos({ invoicing }) {
  const can = useCan()
  const { branch } = useBranch()
  const [category, setCategory] = useState('')
  const [search, setSearch] = useState('')
  const ds = useDebounced(search)
  const { data, reload } = useApi('/store/products/', { category: category || undefined, search: ds || undefined, page_size: 100 })
  const [cart, setCart] = useState([])
  const [member, setMember] = useState(null)
  const [discount, setDiscount] = useState('')
  const [method, setMethod] = useState('cash')
  const [quote, setQuote] = useState(null)
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState(null)
  const [invoiceFor, setInvoiceFor] = useState(null)
  const products = data?.results || []

  const payload = useMemo(() => ({
    items: cart.map((l) => ({ product: l.id, quantity: l.quantity })), member: member?.id || null,
    discount_pct: discount === '' ? null : discount,
  }), [cart, member, discount])
  const key = JSON.stringify(payload)

  useEffect(() => {
    if (!cart.length) { setQuote(null); return }
    const t = setTimeout(() => api.post('/store/orders/quote/', payload).then((r) => setQuote(r.data)).catch(() => setQuote(null)), 200)
    return () => clearTimeout(t)
  }, [key])

  const add = (p) => {
    const inCart = cart.find((l) => l.id === p.id)?.quantity || 0
    if (p.stock !== null && inCart + 1 > p.stock) return toast.error(`Solo quedan ${p.stock} de ${p.name}${branch ? ` en ${branch.name}` : ''}.`)
    setCart(inCart ? cart.map((l) => (l.id === p.id ? { ...l, quantity: l.quantity + 1 } : l)) : [...cart, { ...p, quantity: 1 }])
  }
  const setQty = (id, q) => setCart(cart.map((l) => (l.id === id ? { ...l, quantity: q } : l)).filter((l) => l.quantity > 0))

  const checkout = async () => {
    setSaving(true)
    try {
      const { data: order } = await api.post('/store/orders/', { ...payload, method, discount_reason: discount ? 'Descuento en mostrador' : '' })
      setDone(order)
      setCart([]); setMember(null); setDiscount('')
      reload()
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-4">
        <div className="flex flex-col gap-3">
          <SearchBox value={search} onChange={setSearch} placeholder="Buscar producto, marca o código" className="sm:w-80" />
          <CategoryChips value={category} onChange={setCategory} />
        </div>
        {!data ? <Skeleton className="h-96" /> : products.length === 0 ? (
          <Empty icon={ShoppingBag} title="No hay productos" text={can('store.manage') ? 'Crea productos en la pestaña Inventario.' : 'Pide que carguen productos al inventario.'} />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4">
            {products.map((p) => {
              const out = p.stock !== null && p.stock <= 0
              return (
                <button key={p.id} disabled={out} onClick={() => add(p)} className="card group flex flex-col gap-3 p-3 text-left transition hover:border-white/20 disabled:opacity-40">
                  <ProductTile product={p} size="lg" />
                  <div className="min-w-0 px-1">
                    <p className="line-clamp-2 text-[13px] font-semibold leading-snug text-white">{p.name}</p>
                    <p className="text-xs text-ink-500">{p.brand || CATEGORIES[p.category]?.label}</p>
                    {p.rating?.avg && <Stars value={p.rating.avg} count={p.rating.count} className="mt-1" />}
                  </div>
                  <div className="mt-auto flex items-end justify-between gap-2 px-1">
                    <span className="num text-xl text-white">{money(p.price_with_tax)}</span>
                    {p.stock === null ? <span className="text-[11px] text-ink-500">sin control</span>
                      : <span className={cx('text-[11px] font-semibold', out ? 'text-red-300' : p.low_stock ? 'text-amber-300' : 'text-ink-400')}>{out ? 'agotado' : `${p.stock} en stock`}</span>}
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>

      <Card className="h-fit xl:sticky xl:top-6">
        <CardHeader icon={ShoppingBag} title="Venta" subtitle={branch ? `Sede ${branch.name}` : 'Sede principal'} />
        <div className="mt-4 space-y-4">
          <MemberPicker value={member} onChange={setMember} />
          {cart.length === 0 ? (
            <p className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-ink-500">Toca un producto para agregarlo.</p>
          ) : (
            <ul className="divide-y divide-white/[0.06]">
              {cart.map((l) => (
                <li key={l.id} className="flex items-center gap-3 py-2.5">
                  <ProductTile product={l} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">{l.name}</p>
                    <p className="text-xs text-ink-500">{money(l.price_with_tax)} c/u</p>
                  </div>
                  <div className="flex items-center gap-1 rounded-xl bg-white/[0.05] p-1">
                    <button aria-label="Quitar uno" className="grid h-7 w-7 place-items-center rounded-lg hover:bg-white/10" onClick={() => setQty(l.id, l.quantity - 1)}><Minus className="h-3.5 w-3.5" /></button>
                    <span className="num w-6 text-center text-base">{l.quantity}</span>
                    <button aria-label="Agregar uno" className="grid h-7 w-7 place-items-center rounded-lg hover:bg-white/10" onClick={() => add(l)}><Plus className="h-3.5 w-3.5" /></button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {cart.length > 0 && (
            <>
              <Field label="Descuento %" hint={member?.is_vip && discount === '' ? 'Se aplica el descuento VIP del gimnasio.' : undefined}>
                <Input type="number" min="0" max="100" value={discount} onChange={(e) => setDiscount(e.target.value)} placeholder={member?.is_vip ? 'VIP automático' : '0'} />
              </Field>
              <dl className="space-y-1.5 rounded-xl bg-white/[0.03] p-4 text-sm">
                <div className="flex justify-between text-ink-400"><dt>Subtotal</dt><dd>{money(quote?.subtotal ?? 0)}</dd></div>
                {Number(quote?.discount) > 0 && <div className="flex justify-between text-emerald-300"><dt>{quote.discount_reason || 'Descuento'}</dt><dd>−{money(quote.discount)}</dd></div>}
                <div className="flex justify-between text-ink-400"><dt>IVA</dt><dd>{money(quote?.tax ?? 0)}</dd></div>
                <div className="flex items-end justify-between pt-2"><dt className="font-semibold text-white">Total</dt><dd className="num text-3xl text-white">{money(quote?.total ?? 0)}</dd></div>
              </dl>
              <div className="grid grid-cols-3 gap-2">
                {METHODS.map(([k, label, Icon]) => (
                  <button key={k} onClick={() => setMethod(k)} className={cx('flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-semibold transition', method === k ? 'border-brand bg-brand/10 text-white' : 'border-white/[0.08] text-ink-400 hover:text-white')}>
                    <Icon className="h-4 w-4" />{label}
                  </button>
                ))}
              </div>
              <Button size="lg" className="w-full" loading={saving} onClick={checkout}>Cobrar {money(quote?.total ?? 0)}</Button>
              <p className="text-center text-xs text-ink-500">El cobro se registra a mano. No hay pasarela de pago conectada.</p>
            </>
          )}
        </div>
      </Card>

      <Modal open={!!done} onClose={() => setDone(null)} title={`Venta ${done?.number ?? ''} registrada`} subtitle={done ? `${done.customer_name} · ${done.method_display}` : ''}
        footer={<>
          {invoicing && <Button variant="secondary" icon={FileCheck2} onClick={() => { setInvoiceFor(done); setDone(null) }}>Facturar</Button>}
          <Button onClick={() => setDone(null)}>Nueva venta</Button>
        </>}>
        {done && (
          <div className="space-y-3">
            <div className="flex items-center gap-3 rounded-xl bg-emerald-500/10 p-4 text-emerald-200"><CheckCircle2 className="h-5 w-5" /> Cobrado {money(done.total)}</div>
            <ul className="space-y-1 text-sm">
              {done.items.map((i) => <li key={i.id} className="flex justify-between text-ink-300"><span>{i.quantity} × {i.name}</span><span>{money(i.total)}</span></li>)}
            </ul>
          </div>
        )}
      </Modal>
      <InvoiceModal open={!!invoiceFor} onClose={() => setInvoiceFor(null)} source={invoiceFor && { kind: 'order', id: invoiceFor.id }} total={invoiceFor?.total} />
    </div>
  )
}

/* ------------------------------------------------------------------ Ventas */
function Sales({ invoicing, initialStatus }) {
  const can = useCan()
  const [status, setStatus] = useState(initialStatus || '')
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const ds = useDebounced(search)
  const { data, reload } = useApi('/store/orders/', { status: status || undefined, page, search: ds || undefined })
  const { data: summary, reload: reloadSummary } = useApi('/store/orders/summary/')
  const [paying, setPaying] = useState(null)
  const [cancelling, setCancelling] = useState(null)
  const [reason, setReason] = useState('')
  const [invoiceFor, setInvoiceFor] = useState(null)
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()
  const refresh = () => { reload(); reloadSummary() }

  const pay = async (method) => {
    setBusy(true)
    try {
      await api.post(`/store/orders/${paying.id}/pay/`, { method })
      toast.success(`Venta ${paying.number} cobrada`)
      setPaying(null)
      refresh()
    } catch (e) { toast.error(errorMessage(e)) } finally { setBusy(false) }
  }
  const cancel = async () => {
    setBusy(true)
    try {
      await api.post(`/store/orders/${cancelling.id}/cancel/`, { reason })
      toast.success(`Venta ${cancelling.number} anulada y stock devuelto`)
      setCancelling(null); setReason('')
      refresh()
    } catch (e) { toast.error(errorMessage(e)) } finally { setBusy(false) }
  }

  return (
    <div className="space-y-6">
      {summary && (
        <section className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
          <div className="card grid grid-cols-2 overflow-hidden">
            {[
              ['Vendido hoy', money(summary.today_total), `${summary.today_orders} ventas`],
              ['Este mes', money(summary.month_total), 'ventas pagadas'],
              ['Por entregar', summary.pending, 'pedidos de la app'],
              ['Poco stock', summary.low_stock, 'productos'],
            ].map(([l, v, h], i) => (
              <div key={l} className={cx('p-5 sm:p-6', i % 2 === 0 && 'border-r border-white/[0.06]', i < 2 && 'border-b border-white/[0.06]')}>
                <p className="text-[13px] font-medium text-ink-400">{l}</p>
                <p className="kpi mt-3 text-[34px]">{v}</p>
                <p className="mt-2 text-xs text-ink-400">{h}</p>
              </div>
            ))}
          </div>
          <Card>
            <CardHeader title="Ventas de la tienda" subtitle="Últimos 30 días" />
            <div className="mt-3"><BarsChart data={summary.series} x="date" y="total" height={170} formatter={(v) => money(v)} xFormatter={shortDate} highlightLast /></div>
          </Card>
        </section>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={status} onChange={(v) => { setStatus(v); setPage(1) }} tabs={[
          { value: '', label: 'Todas' }, { value: 'pending', label: 'Por entregar', count: summary?.pending }, { value: 'paid', label: 'Pagadas' }, { value: 'cancelled', label: 'Anuladas' },
        ]} />
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1) }} placeholder="Buscar cliente" className="sm:w-72" />
      </div>
      {!data ? <Skeleton className="h-80" /> : data.results.length === 0 ? (
        <Empty icon={Receipt} title="Sin ventas" text="Las ventas del mostrador y los pedidos de la app aparecen aquí." />
      ) : (
        <Card pad={false} className="overflow-hidden">
          <ul className="divide-y divide-white/[0.06]">
            {data.results.map((o) => (
              <li key={o.id} className="flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-4">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/[0.05] font-display text-lg font-bold text-ink-300">{o.number}</div>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-white">{o.customer_name}{o.member_info && <span className="ml-2 text-xs font-normal text-ink-500">Socio {o.member_info.code}</span>}</p>
                    <p className="truncate text-sm text-ink-400">{o.items.map((i) => `${i.quantity} × ${i.name}`).join(', ')}</p>
                    <p className="text-xs text-ink-500">{o.channel_display} · {o.branch_name} · {timeAgo(o.created_at)}{o.discount_reason ? ` · ${o.discount_reason}` : ''}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                  <Badge tone={STATUS_TONE[o.status]} dot>{o.status_display}</Badge>
                  {o.invoice && <Badge tone={o.invoice.status === 'voided' ? 'gray' : 'blue'}>Factura {o.invoice.number.slice(-4)}</Badge>}
                  <span className="num w-24 text-right text-2xl text-white">{money(o.total)}</span>
                  {o.status === 'pending' && can('store.sell') && <Button size="sm" onClick={() => setPaying(o)}>Cobrar y entregar</Button>}
                  {o.status === 'paid' && invoicing && !o.invoice && <Button size="sm" variant="secondary" icon={FileCheck2} onClick={() => setInvoiceFor(o)}>Facturar</Button>}
                  {o.invoice && <Button size="sm" variant="ghost" icon={FileText} onClick={() => navigate(`/facturas/${o.invoice.id}`)}>Ver factura</Button>}
                  {o.status !== 'cancelled' && <IconButton icon={Ban} label="Anular venta" onClick={() => setCancelling(o)} />}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {data && <Pagination page={page} count={data.count} onChange={setPage} />}

      <Modal open={!!paying} onClose={() => setPaying(null)} title={`Cobrar pedido ${paying?.number ?? ''}`} subtitle={paying ? `${paying.customer_name} · ${money(paying.total)}` : ''}>
        <p className="mb-4 text-sm text-ink-400">¿Cómo pagó? Al cobrar, el pedido queda entregado.</p>
        <div className="grid grid-cols-3 gap-2">
          {METHODS.map(([k, label, Icon]) => <Button key={k} variant="secondary" size="lg" icon={Icon} loading={busy} onClick={() => pay(k)}>{label}</Button>)}
        </div>
      </Modal>
      <Modal open={!!cancelling} onClose={() => setCancelling(null)} title={`Anular venta ${cancelling?.number ?? ''}`} subtitle="El stock vuelve al inventario."
        footer={<><Button variant="ghost" onClick={() => setCancelling(null)}>Volver</Button><Button variant="danger" loading={busy} onClick={cancel}>Anular venta</Button></>}>
        {cancelling?.invoice && cancelling.invoice.status !== 'voided' && <p className="mb-3 rounded-xl bg-amber-500/10 p-3 text-sm text-amber-200">Su factura {cancelling.invoice.number} también quedará anulada.</p>}
        <Field label={cancelling?.status === 'paid' ? 'Motivo (obligatorio)' : 'Motivo'}><Textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
      </Modal>
      <InvoiceModal open={!!invoiceFor} onClose={() => setInvoiceFor(null)} source={invoiceFor && { kind: 'order', id: invoiceFor.id }} total={invoiceFor?.total} onDone={refresh} />
    </div>
  )
}

/* ------------------------------------------------------------------ Inventario */
const EMPTY = { name: '', category: 'supplements', brand: '', sku: '', price: '', cost: '', tax_rate: '15', min_stock: 5, track_stock: true, color: '#F97316', vip_only: false, is_active: true, description: '', initial_stock: '' }
const COLORS = ['#F97316', '#22C55E', '#3B82F6', '#A855F7', '#EAB308', '#EC4899', '#14B8A6', '#EF4444', '#94A3B8']

function ProductModal({ open, onClose, product, onSaved }) {
  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  useEffect(() => { if (open) { setForm(product ? { ...EMPTY, ...product, initial_stock: '' } : EMPTY); setErrors({}) } }, [open, product])
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const save = async () => {
    setSaving(true)
    try {
      const body = { ...form, initial_stock: form.initial_stock === '' ? undefined : Number(form.initial_stock) }
      if (product) await api.patch(`/store/products/${product.id}/`, body)
      else await api.post('/store/products/', body)
      toast.success(product ? 'Producto actualizado' : 'Producto creado')
      onSaved(); onClose()
    } catch (e) {
      setErrors(e.response?.data?.details || {})
      toast.error(errorMessage(e))
    } finally { setSaving(false) }
  }
  const margin = Number(form.price) > 0 && Number(form.cost) > 0 ? Math.round((1 - Number(form.cost) / Number(form.price)) * 100) : null
  return (
    <Modal open={open} onClose={onClose} size="lg" title={product ? 'Editar producto' : 'Nuevo producto'}
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button loading={saving} onClick={save}>{product ? 'Guardar cambios' : 'Crear producto'}</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre" error={errors.name?.[0]} className="sm:col-span-2"><Input value={form.name} onChange={set('name')} placeholder="Proteína whey 2 lb" /></Field>
        <Field label="Categoría"><Select value={form.category} onChange={set('category')}>{Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></Field>
        <Field label="Marca"><Input value={form.brand} onChange={set('brand')} /></Field>
        <Field label="Precio sin IVA" error={errors.price?.[0]}><Input type="number" step="0.01" min="0" value={form.price} onChange={set('price')} /></Field>
        <Field label="IVA" error={errors.tax_rate?.[0]}><Select value={String(Number(form.tax_rate))} onChange={set('tax_rate')}><option value="15">15 %</option><option value="5">5 %</option><option value="0">0 %</option></Select></Field>
        <Field label="Costo" hint={margin !== null ? `Margen ${margin} %` : undefined} error={errors.cost?.[0]}><Input type="number" step="0.01" min="0" value={form.cost} onChange={set('cost')} /></Field>
        <Field label="Código (SKU)"><Input value={form.sku} onChange={set('sku')} /></Field>
        <div className="sm:col-span-2"><Toggle checked={form.track_stock} onChange={(v) => setForm({ ...form, track_stock: v })} label="Controlar inventario" description="Descuenta stock en cada venta y avisa cuando queda poco." /></div>
        {form.track_stock && <Field label="Stock mínimo" error={errors.min_stock?.[0]}><Input type="number" min="0" value={form.min_stock} onChange={set('min_stock')} /></Field>}
        {form.track_stock && !product && <Field label="Stock inicial en la sede elegida"><Input type="number" min="0" value={form.initial_stock} onChange={set('initial_stock')} /></Field>}
        <div className="sm:col-span-2"><Toggle checked={form.vip_only} onChange={(v) => setForm({ ...form, vip_only: v })} label="Solo para socios VIP" /></div>
        {product && <div className="sm:col-span-2"><Toggle checked={form.is_active} onChange={(v) => setForm({ ...form, is_active: v })} label="A la venta" /></div>}
        <Field label="Color" className="sm:col-span-2">
          <div className="flex flex-wrap gap-2">{COLORS.map((c) => <button key={c} aria-label={`Color ${c}`} onClick={() => setForm({ ...form, color: c })} className={cx('h-8 w-8 rounded-full ring-offset-2 ring-offset-ink-900', form.color === c && 'ring-2 ring-white')} style={{ background: c }} />)}</div>
        </Field>
        <Field label="Descripción" className="sm:col-span-2"><Textarea rows={2} value={form.description} onChange={set('description')} /></Field>
      </div>
    </Modal>
  )
}

function StockModal({ open, onClose, product, kind, onSaved }) {
  const { branches } = useBranch()
  const [form, setForm] = useState({ quantity: '', reason: '', unit_cost: '' })
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    if (!open || !product) return
    setErrors({})
    setForm({ branch_id: branches[0]?.id, to_branch_id: branches[1]?.id, quantity: '', unit_cost: product.cost, reason: '' })
  }, [open, product?.id, kind])
  if (!product) return null
  const level = (id) => product.stock_by_branch?.find((s) => s.branch === Number(id))?.quantity ?? 0
  const titles = { restock: 'Ingresar mercadería', adjust: 'Ajustar por conteo', transfer: 'Trasladar entre sedes' }
  const save = async () => {
    setSaving(true)
    try {
      await api.post(`/store/products/${product.id}/${kind}/`, { ...form, quantity: Number(form.quantity) })
      toast.success({ restock: 'Ingreso registrado', adjust: 'Stock ajustado', transfer: 'Traslado registrado' }[kind])
      onSaved(); onClose()
    } catch (e) {
      setErrors(e.response?.data?.details || {})
      toast.error(errorMessage(e))
    } finally { setSaving(false) }
  }
  return (
    <Modal open={open} onClose={onClose} title={titles[kind]} subtitle={product.name}
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button loading={saving} onClick={save}>{titles[kind]}</Button></>}>
      <div className="grid gap-4">
        <Field label={kind === 'transfer' ? 'Desde' : 'Sede'} hint={`Hay ${level(form.branch_id)} en esta sede.`}>
          <Select value={form.branch_id || ''} onChange={(e) => setForm({ ...form, branch_id: Number(e.target.value) })}>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select>
        </Field>
        {kind === 'transfer' && (
          <Field label="Hacia" error={errors.to_branch_id?.[0]}>
            <Select value={form.to_branch_id || ''} onChange={(e) => setForm({ ...form, to_branch_id: Number(e.target.value) })}>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select>
          </Field>
        )}
        <Field label={kind === 'adjust' ? 'Cantidad contada' : 'Cantidad'} error={errors.quantity?.[0]}>
          <Input type="number" min="0" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} autoFocus />
        </Field>
        {kind === 'restock' && <Field label="Costo unitario"><Input type="number" step="0.01" value={form.unit_cost || ''} onChange={(e) => setForm({ ...form, unit_cost: e.target.value })} /></Field>}
        {kind !== 'transfer' && <Field label={kind === 'adjust' ? 'Motivo (obligatorio)' : 'Nota o factura del proveedor'} error={errors.reason?.[0]}><Input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder={kind === 'adjust' ? 'Conteo físico, producto dañado…' : ''} /></Field>}
      </div>
    </Modal>
  )
}

function Inventory({ initialLow }) {
  const { branches, branch } = useBranch()
  const [view, setView] = useState('products')
  const [category, setCategory] = useState('')
  const [low, setLow] = useState(!!initialLow)
  const [search, setSearch] = useState('')
  const ds = useDebounced(search)
  const { data, reload } = useApi('/store/products/', { category: category || undefined, search: ds || undefined, low: low ? 1 : undefined, page_size: 100 })
  const [movPage, setMovPage] = useState(1)
  const { data: movements, reload: reloadMov } = useApi(view === 'movements' ? '/store/products/movements/' : null, { page: movPage })
  const [editing, setEditing] = useState(null)
  const [stock, setStock] = useState(null)
  const [removing, setRemoving] = useState(null)
  const refresh = () => { reload(); reloadMov() }

  const remove = async () => {
    try {
      const r = await api.delete(`/store/products/${removing.id}/`)
      toast.success(r.data?.detail || 'Producto borrado')
      setRemoving(null); refresh()
    } catch (e) { toast.error(errorMessage(e)) }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs value={view} onChange={setView} tabs={[{ value: 'products', label: 'Productos' }, { value: 'movements', label: 'Movimientos' }]} />
        <Button icon={Plus} onClick={() => setEditing({})}>Nuevo producto</Button>
      </div>
      {view === 'products' ? (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <SearchBox value={search} onChange={setSearch} placeholder="Buscar producto" className="sm:w-72" />
            <CategoryChips value={category} onChange={setCategory} />
            <button onClick={() => setLow(!low)} className={cx('flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition sm:ml-auto', low ? 'bg-amber-400 text-ink-950' : 'bg-amber-500/10 text-amber-300')}>
              <AlertTriangle className="h-4 w-4" /> Poco stock
            </button>
          </div>
          {!data ? <Skeleton className="h-96" /> : data.results.length === 0 ? (
            <Empty icon={PackagePlus} title={low ? 'Nada con poco stock' : 'Todavía no hay productos'} text={low ? 'Todo el inventario está sobre el mínimo.' : 'Crea el primero para empezar a vender.'} />
          ) : (
            <Card pad={false} className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-sm">
                <thead className="text-left text-xs text-ink-500">
                  <tr className="border-b border-white/[0.06]">
                    <th className="px-5 py-3 font-medium">Producto</th>
                    <th className="px-3 py-3 text-right font-medium">Precio con IVA</th>
                    <th className="px-3 py-3 text-right font-medium">Costo</th>
                    {branches.map((b) => <th key={b.id} className={cx('px-3 py-3 text-right font-medium', branch?.id === b.id && 'text-white')}>{b.name}</th>)}
                    <th className="px-3 py-3 text-right font-medium">Total</th>
                    <th className="px-5 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {data.results.map((p) => {
                    const total = p.track_stock ? p.stock_by_branch.reduce((a, s) => a + s.quantity, 0) : null
                    return (
                      <tr key={p.id} className={cx(!p.is_active && 'opacity-50')}>
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-3">
                            <ProductTile product={p} size="sm" />
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-white">{p.name}{p.vip_only && <Crown className="ml-1.5 inline h-3.5 w-3.5 text-amber-300" />}</p>
                              <p className="text-xs text-ink-500">{p.category_display}{p.brand ? ` · ${p.brand}` : ''}{!p.is_active ? ' · retirado' : ''}</p>
                            </div>
                          </div>
                        </td>
                        <td className="num px-3 py-3 text-right text-lg text-white">{money(p.price_with_tax)}</td>
                        <td className="px-3 py-3 text-right text-ink-400">{money(p.cost)}</td>
                        {branches.map((b) => {
                          const q = p.track_stock ? p.stock_by_branch.find((s) => s.branch === b.id)?.quantity ?? 0 : null
                          return <td key={b.id} className={cx('num px-3 py-3 text-right text-lg', q === null ? 'text-ink-600' : q <= p.min_stock ? 'text-amber-300' : 'text-ink-200')}>{q === null ? '—' : q}</td>
                        })}
                        <td className="px-3 py-3 text-right">{total === null ? <span className="text-ink-600">—</span> : <span className={cx('num text-lg', p.low_stock ? 'text-amber-300' : 'text-white')}>{total}</span>}</td>
                        <td className="px-5 py-3">
                          <div className="flex justify-end gap-0.5">
                            {p.track_stock && <IconButton icon={PackagePlus} label="Ingresar mercadería" onClick={() => setStock({ product: p, kind: 'restock' })} />}
                            {p.track_stock && <IconButton icon={SlidersHorizontal} label="Ajustar por conteo" onClick={() => setStock({ product: p, kind: 'adjust' })} />}
                            {p.track_stock && branches.length > 1 && <IconButton icon={ArrowLeftRight} label="Trasladar entre sedes" onClick={() => setStock({ product: p, kind: 'transfer' })} />}
                            <IconButton icon={Pencil} label="Editar" onClick={() => setEditing(p)} />
                            <IconButton icon={Trash2} label="Eliminar" onClick={() => setRemoving(p)} />
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </Card>
          )}
        </>
      ) : !movements ? <Skeleton className="h-80" /> : (
        <>
          <Card pad={false} className="overflow-hidden">
            <ul className="divide-y divide-white/[0.06]">
              {movements.results.map((m) => (
                <li key={m.id} className="flex items-center gap-4 px-5 py-3 text-sm">
                  <span className={cx('num w-14 text-right text-xl', m.quantity > 0 ? 'text-emerald-300' : 'text-red-300')}>{m.quantity > 0 ? `+${m.quantity}` : m.quantity}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-white">{m.product_name}</p>
                    <p className="truncate text-xs text-ink-500">{m.kind_display}{m.reason ? ` · ${m.reason}` : ''} · {m.branch_name}{m.by ? ` · ${m.by}` : ''}</p>
                  </div>
                  <div className="text-right"><p className="text-xs text-ink-500">Saldo</p><p className="num text-lg text-ink-200">{m.balance}</p></div>
                  <span className="hidden w-28 text-right text-xs text-ink-500 sm:block">{shortDate(m.created_at)} {time(m.created_at)}</span>
                </li>
              ))}
            </ul>
          </Card>
          <Pagination page={movPage} count={movements.count} onChange={setMovPage} />
        </>
      )}
      <ProductModal open={!!editing} product={editing?.id ? editing : null} onClose={() => setEditing(null)} onSaved={refresh} />
      <StockModal open={!!stock} product={stock?.product} kind={stock?.kind} onClose={() => setStock(null)} onSaved={refresh} />
      <ConfirmModal open={!!removing} onClose={() => setRemoving(null)} onConfirm={remove} danger title="¿Eliminar producto?" confirmLabel="Eliminar"
        text={`Si ${removing?.name} ya tiene ventas, lo retiramos de la venta para conservar el historial.`} />
    </div>
  )
}

/* ------------------------------------------------------------------ Página */
export default function Store() {
  const can = useCan()
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const params = new URLSearchParams(search)
  const tab = pathname.endsWith('/ventas') ? 'sales' : pathname.endsWith('/inventario') ? 'inventory' : 'pos'
  const { data: inv } = useApi(can('invoices.manage') ? '/invoices/settings/' : null)
  const invoicing = !!inv?.enabled && inv.problems?.length === 0
  const tabs = [
    can('store.sell') && { value: 'pos', label: 'Vender', path: '/tienda' },
    can('store.sell') && { value: 'sales', label: 'Ventas', path: '/tienda/ventas' },
    can('store.manage') && { value: 'inventory', label: 'Inventario', path: '/tienda/inventario' },
  ].filter(Boolean)
  const current = tabs.find((t) => t.value === tab) ? tab : tabs[0]?.value
  return (
    <div className="space-y-6">
      <PageHeader title="Tienda" subtitle="Suplementos, bebidas y accesorios con inventario por sede. Los cobros se registran a mano."
        actions={<Tabs value={current} onChange={(v) => navigate(tabs.find((t) => t.value === v).path)} tabs={tabs} />} />
      {current === 'pos' && <Pos invoicing={invoicing} />}
      {current === 'sales' && <Sales invoicing={invoicing} initialStatus={params.get('status')} />}
      {current === 'inventory' && <Inventory initialLow={params.get('low') === '1'} />}
    </div>
  )
}

