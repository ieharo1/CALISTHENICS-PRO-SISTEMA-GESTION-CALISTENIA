import { useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Upload, XCircle } from 'lucide-react'
import api, { errorMessage } from '../lib/api'
import { cx, shortDate } from '../lib/format'
import { Badge, Button, Modal, Toggle } from './ui'

export default function ImportMembers({ open, onClose, onDone }) {
  const input = useRef(null)
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [busy, setBusy] = useState(false)
  const [skip, setSkip] = useState(true)
  const [onlyErrors, setOnlyErrors] = useState(false)
  const reset = () => { setFile(null); setPreview(null); setOnlyErrors(false) }
  const close = () => { reset(); onClose() }
  const send = async (f, commit = false) => {
    const body = new FormData()
    body.append('file', f)
    if (commit) { body.append('commit', '1'); if (skip) body.append('skip_invalid', '1') }
    return api.post('/members-import/', body, { headers: { 'Content-Type': 'multipart/form-data' } })
  }
  const pick = async (f) => {
    if (!f) return
    setFile(f); setBusy(true)
    try { const { data } = await send(f); setPreview(data) } catch (e) { toast.error(errorMessage(e)); setFile(null) } finally { setBusy(false) }
  }
  const commit = async () => {
    setBusy(true)
    try {
      const { data } = await send(file, true)
      toast.success(`Importaste ${data.created} ${data.created === 1 ? 'socio' : 'socios'}`)
      onDone(); close()
    } catch (e) { toast.error(errorMessage(e)) } finally { setBusy(false) }
  }
  const template = async () => {
    const res = await api.get('/members-import/template/', { responseType: 'blob' })
    const url = URL.createObjectURL(res.data)
    const a = document.createElement('a'); a.href = url; a.download = 'plantilla-socios.csv'; a.click(); URL.revokeObjectURL(url)
  }
  const rows = (preview?.rows || []).filter((r) => !onlyErrors || r.errors.length)
  return (
    <Modal open={open} onClose={close} size="xl" title="Importar socios" subtitle="Trae a tus socios desde Excel o desde tu sistema anterior"
      footer={preview ? <>
        <Button variant="ghost" onClick={reset}>Elegir otro archivo</Button>
        <Button icon={Upload} loading={busy} disabled={!preview.valid || (preview.invalid > 0 && !skip)} onClick={commit}>
          Importar {preview.valid} {preview.valid === 1 ? 'socio' : 'socios'}
        </Button>
      </> : <Button variant="ghost" onClick={close}>Cancelar</Button>}>
      {!preview ? (
        <div className="space-y-5">
          <button onClick={() => input.current?.click()} disabled={busy}
            onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]) }}
            className="flex w-full flex-col items-center gap-3 rounded-hero border-2 border-dashed border-white/10 px-6 py-12 text-center transition hover:border-brand/60 hover:bg-white/[0.02]">
            <FileSpreadsheet className="h-10 w-10 text-brand" />
            <p className="font-display text-2xl font-bold text-white">{busy ? 'Revisando el archivo…' : 'Arrastra tu Excel o CSV aquí'}</p>
            <p className="text-sm text-ink-400">o toca para elegirlo. Hasta 2.000 socios por archivo.</p>
          </button>
          <input ref={input} type="file" accept=".xlsx,.csv,.txt" className="hidden" onChange={(e) => pick(e.target.files[0])} />
          <div className="grid gap-4 rounded-2xl bg-white/[0.03] p-4 text-sm text-ink-300 ring-1 ring-white/[0.05] sm:grid-cols-[1fr_auto] sm:items-center">
            <p>La primera fila debe tener los títulos. Reconocemos <span className="text-white">nombre, apellido, correo, teléfono, cédula, nacimiento, género, sede, plan, inicio, fin y pagado</span>. Solo el nombre es obligatorio. Si pones plan e inicio, se crea su membresía.</p>
            <Button variant="secondary" icon={Download} onClick={template}>Descargar plantilla</Button>
          </div>
        </div>
      ) : (
        <div>
          <div className="mb-4 grid grid-cols-3 gap-3">
            <div className="rounded-2xl bg-white/[0.04] p-4"><p className="text-[13px] text-ink-400">En el archivo</p><p className="kpi mt-2 text-3xl">{preview.total}</p></div>
            <div className="rounded-2xl bg-green-500/10 p-4"><p className="text-[13px] text-green-300">Listos para importar</p><p className="kpi mt-2 text-3xl text-green-300">{preview.valid}</p><p className="text-xs text-ink-500">{preview.with_plan} con membresía</p></div>
            <div className={cx('rounded-2xl p-4', preview.invalid ? 'bg-red-500/10' : 'bg-white/[0.04]')}><p className={cx('text-[13px]', preview.invalid ? 'text-red-300' : 'text-ink-400')}>Con errores</p><p className={cx('kpi mt-2 text-3xl', preview.invalid && 'text-red-300')}>{preview.invalid}</p></div>
          </div>
          {preview.invalid > 0 && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/[0.03] p-3 ring-1 ring-white/[0.05]">
              <Toggle checked={skip} onChange={setSkip} label="Importar solo las filas sin errores" description="Las filas con errores quedan fuera; corrígelas y súbelas después." />
              <Button size="sm" variant="ghost" onClick={() => setOnlyErrors(!onlyErrors)}>{onlyErrors ? 'Ver todas las filas' : 'Ver solo errores'}</Button>
            </div>
          )}
          <div className="overflow-x-auto rounded-2xl ring-1 ring-white/[0.06]">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-white/[0.03] text-left text-xs text-ink-400">
                <tr><th className="px-3 py-2.5">Fila</th><th className="px-3 py-2.5">Socio</th><th className="px-3 py-2.5">Contacto</th><th className="px-3 py-2.5">Plan</th><th className="px-3 py-2.5">Revisión</th></tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {rows.map((r) => (
                  <tr key={r.row} className={cx(r.errors.length && 'bg-red-500/[0.04]')}>
                    <td className="num px-3 py-2.5 text-ink-500">{r.row}</td>
                    <td className="px-3 py-2.5"><p className="font-semibold text-white">{r.name || '—'}</p>{r.id_number && <p className="text-xs text-ink-500">{r.id_number}</p>}</td>
                    <td className="px-3 py-2.5 text-xs text-ink-300"><p>{r.email || '—'}</p><p>{r.phone}</p></td>
                    <td className="px-3 py-2.5 text-xs text-ink-300">{r.plan ? <><p className="text-white">{r.plan}</p><p>{r.start && shortDate(r.start)}{r.end && ` al ${shortDate(r.end)}`}{!r.paid && <Badge tone="amber" className="ml-1">Pendiente</Badge>}</p></> : '—'}{r.branch && <p className="text-ink-500">Sede {r.branch}</p>}</td>
                    <td className="px-3 py-2.5 text-xs">
                      {r.errors.length ? r.errors.map((e) => <p key={e} className="flex items-start gap-1 text-red-300"><XCircle className="mt-px h-3.5 w-3.5 shrink-0" />{e}</p>)
                        : r.warnings.length ? r.warnings.map((w) => <p key={w} className="flex items-start gap-1 text-amber-300"><AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" />{w}</p>)
                          : <p className="flex items-center gap-1 text-green-300"><CheckCircle2 className="h-3.5 w-3.5" />Lista</p>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Modal>
  )
}
