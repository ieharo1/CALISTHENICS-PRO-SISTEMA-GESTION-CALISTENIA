import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useApi, useDebounced } from '../lib/useApi'
import { MUSCLES } from '../lib/format'
import { Badge, Modal, SearchBox, Select, Spinner } from './ui'
import ExerciseMedia from './ExerciseMedia'

export default function ExercisePicker({ open, onClose, onPick }) {
  const [search, setSearch] = useState('')
  const [muscle, setMuscle] = useState('')
  const q = useDebounced(search)
  const { data, loading } = useApi(open ? '/exercises/' : null, { search: q, muscle_group: muscle, page_size: 60 })
  return (
    <Modal open={open} onClose={onClose} title="Agregar ejercicio" size="lg">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <SearchBox value={search} onChange={setSearch} className="flex-1" placeholder="Buscar ejercicio" />
        <Select value={muscle} onChange={(e) => setMuscle(e.target.value)} className="sm:w-48">
          <option value="">Todos los músculos</option>
          {Object.entries(MUSCLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
      </div>
      {loading && !data ? <Spinner /> : (
        <div className="grid gap-2 sm:grid-cols-2">
          {(data?.results || []).map((e) => (
            <button key={e.id} onClick={() => { onPick(e); onClose() }} className="group flex items-center gap-3 rounded-2xl bg-white/[0.03] p-2 text-left ring-1 ring-white/[0.06] transition hover:bg-white/[0.06] hover:ring-brand/50">
              <ExerciseMedia exercise={e} animate="hover" compact className="h-16 w-16 shrink-0" rounded="rounded-xl" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-white">{e.name}</span>
                <span className="mt-1 flex gap-1"><Badge>{e.muscle_group_display}</Badge>{e.is_custom && <Badge tone="brand">Propio</Badge>}</span>
              </span>
              <Plus className="h-4 w-4 text-ink-500" />
            </button>
          ))}
        </div>
      )}
    </Modal>
  )
}
