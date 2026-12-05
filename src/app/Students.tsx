import { useCallback, useEffect, useState, type FormEvent } from 'react'
import type { Student } from '../domain/types'
import { useRepo } from './RepoContext'

export function Students() {
  const repo = useRepo()
  const [students, setStudents] = useState<Student[]>([])
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null)

  const reload = useCallback(async () => setStudents(await repo.listStudents()), [repo])
  useEffect(() => { void reload() }, [reload])

  async function add(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    if (!name.trim()) { setError('Zadaj meno žiaka'); return }
    setError('')
    setBusy(true)
    try {
      await repo.addStudent(name.trim())
      setName('')
      await reload()
    } finally {
      setBusy(false)
    }
  }

  async function saveRename(e: FormEvent) {
    e.preventDefault()
    if (!editing || !editing.name.trim()) return
    await repo.renameStudent(editing.id, editing.name.trim())
    setEditing(null)
    await reload()
  }

  async function archive(id: string, archived: boolean) {
    await repo.setStudentArchived(id, archived)
    await reload()
  }

  const active = students.filter((s) => !s.archived)
  const archived = students.filter((s) => s.archived)

  return (
    <section aria-label="Žiaci">
      <h1>Žiaci ({active.length})</h1>
      <form onSubmit={add}>
        <label>
          Meno žiaka
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <button type="submit" disabled={busy}>Pridať</button>
        {error && <p role="alert" className="error">{error}</p>}
      </form>
      <ul>
        {active.map((s) => (
          <li key={s.id}>
            {editing?.id === s.id ? (
              <form onSubmit={saveRename}>
                <label>
                  Nové meno
                  <input value={editing.name} onChange={(e) => setEditing({ id: s.id, name: e.target.value })} />
                </label>
                <button type="submit">Uložiť</button>
                <button type="button" onClick={() => setEditing(null)}>Zrušiť</button>
              </form>
            ) : (
              <>
                <span>{s.name}</span>
                <button aria-label={`Premenovať ${s.name}`} onClick={() => setEditing({ id: s.id, name: s.name })}>Premenovať</button>
                <button aria-label={`Archivovať ${s.name}`} onClick={() => archive(s.id, true)}>Archivovať</button>
              </>
            )}
          </li>
        ))}
      </ul>
      {archived.length > 0 && (
        <section aria-label="Archív">
          <h2>Archív</h2>
          <ul>
            {archived.map((s) => (
              <li key={s.id}>
                <span>{s.name}</span>
                <button aria-label={`Obnoviť ${s.name}`} onClick={() => archive(s.id, false)}>Obnoviť</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  )
}
