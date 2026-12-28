import { Fragment, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Check, Lock, RotateCcw, Save } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { cx } from '../../lib/format'
import { useRole } from '../../store/session'
import { Button, Card, ConfirmModal, Skeleton } from '../../components/ui'

/** Matriz de permisos por rol. Solo el dueño la cambia; el resto la ve. */
export default function PermissionsSettings() {
  const { data, loading, setData } = useApi('/gym/permissions/')
  const { isOwner } = useRole()
  const [roles, setRoles] = useState(null)
  const [saving, setSaving] = useState(false)
  const [resetting, setResetting] = useState(false)
  useEffect(() => {
    if (data) setRoles(Object.fromEntries(data.roles.map((r) => [r.role, new Set(r.permissions)])))
  }, [data])
  if (loading || !data || !roles) return <Skeleton className="h-96" />

  const groups = [...new Set(data.permissions.map((p) => p.group))]
  const toggle = (role, key) => {
    const next = new Set(roles[role])
    next.has(key) ? next.delete(key) : next.add(key)
    setRoles({ ...roles, [role]: next })
  }
  const dirty = data.roles.some((r) => r.editable && (r.permissions.length !== roles[r.role].size || r.permissions.some((p) => !roles[r.role].has(p))))
  const save = async () => {
    setSaving(true)
    try {
      const body = { roles: Object.fromEntries(data.roles.filter((r) => r.editable).map((r) => [r.role, [...roles[r.role]]])) }
      const { data: saved } = await api.put('/gym/permissions/', body)
      setData(saved)
      toast.success('Permisos guardados. Se aplican la próxima vez que cada persona abra la app.')
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }
  const reset = async () => {
    const { data: saved } = await api.delete('/gym/permissions/')
    setData(saved)
    setResetting(false)
    toast.success('Volviste a los permisos de fábrica')
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-ink-400">{isOwner ? 'Marca lo que puede hacer cada rol. El dueño siempre puede todo.' : 'Así están los permisos de cada rol. Solo el dueño puede cambiarlos.'}</p>
        {isOwner && (
          <div className="flex gap-2">
            <Button variant="ghost" icon={RotateCcw} onClick={() => setResetting(true)}>Permisos de fábrica</Button>
            <Button icon={Save} onClick={save} loading={saving} disabled={!dirty}>Guardar permisos</Button>
          </div>
        )}
      </div>
      <Card pad={false} className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="sticky top-0 bg-ink-900">
            <tr className="border-b border-white/[0.06]">
              <th className="px-5 py-4 text-left text-xs font-medium text-ink-500">Permiso</th>
              {data.roles.map((r) => (
                <th key={r.role} className="w-32 px-3 py-4 text-center">
                  <span className="block text-sm font-semibold text-white">{r.label}</span>
                  <span className="text-[11px] font-normal text-ink-500">{r.editable ? `${roles[r.role].size} permisos` : 'Todo'}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <Fragment key={g}>
                <tr><td colSpan={data.roles.length + 1} className="px-5 pb-2 pt-5 text-xs font-semibold text-brand">{g}</td></tr>
                {data.permissions.filter((p) => p.group === g).map((p) => (
                  <tr key={p.key} className="table-row">
                    <td className="px-5 py-2.5 text-ink-200">{p.label}</td>
                    {data.roles.map((r) => {
                      const on = roles[r.role].has(p.key)
                      const editable = isOwner && r.editable
                      return (
                        <td key={r.role} className="px-3 py-2 text-center">
                          <button type="button" disabled={!editable} onClick={() => toggle(r.role, p.key)} aria-label={`${p.label} para ${r.label}`} aria-pressed={on}
                            className={cx('mx-auto grid h-8 w-8 place-items-center rounded-lg transition', on ? 'bg-emerald-400 text-ink-950' : 'bg-white/[0.05] text-ink-600', editable ? 'hover:ring-2 hover:ring-white/20' : 'cursor-default')}>
                            {on ? <Check className="h-4 w-4" strokeWidth={3} /> : !r.editable ? <Lock className="h-3.5 w-3.5" /> : null}
                          </button>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </Card>
      <ConfirmModal open={resetting} onClose={() => setResetting(false)} onConfirm={reset} confirmLabel="Volver a los de fábrica"
        title="¿Volver a los permisos de fábrica?" text="Se borran los cambios que hiciste en los permisos de administrador, recepción y entrenador." />
    </div>
  )
}
