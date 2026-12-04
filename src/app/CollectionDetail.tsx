import { useState } from 'react'
import { collectionSummary } from '../domain/ledger'
import { today } from '../domain/date'
import { formatEur } from '../domain/money'
import { CloseCollectionDialog } from './CloseCollectionDialog'
import { useRepo } from './RepoContext'
import { useData } from './useData'

export function CollectionDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const repo = useRepo()
  const { data, reload } = useData()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [closing, setClosing] = useState(false)
  if (!data) return <p>Načítavam…</p>
  const c = data.collections.find((x) => x.id === id)
  if (!c) return <p>Zbierka sa nenašla.</p>
  const s = collectionSummary(c, data.txs)
  const closed = c.closedAt !== null
  const nameOf = (sid: string) => data.students.find((x) => x.id === sid)?.name ?? '?'
  const participants = [...c.studentIds].sort((a, b) => nameOf(a).localeCompare(nameOf(b), 'sk'))

  async function toggle(studentId: string, checked: boolean) {
    if (busy) return
    if (!checked && !window.confirm(`Zrušiť platbu od ${nameOf(studentId)}?`)) return
    setBusy(true)
    setError('')
    try {
      await repo.setPayment(id, studentId, checked, today())
      await reload()
    } catch (e) {
      setError(e instanceof Error && e.message === 'collection-closed' ? 'Zbierka je uzatvorená.' : 'Nepodarilo sa uložiť.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-label={c.name}>
      <button onClick={onBack}>← Späť</button>
      <h1>{c.name}{closed ? ' (uzatvorená)' : ''}</h1>
      <p>{formatEur(c.centsPerChild)} na dieťa</p>
      <p>
        Vyzbieralo sa {formatEur(s.collected)} z {formatEur(s.expected)}, chýba {s.missingIds.length}
      </p>
      {error && <p role="alert" className="error">{error}</p>}
      <ul className="tick-list">
        {participants.map((sid) => (
          <li key={sid}>
            <label>
              <input
                type="checkbox"
                checked={s.paidIds.includes(sid)}
                disabled={closed || busy}
                onChange={(e) => toggle(sid, e.target.checked)}
              />
              {nameOf(sid)}
            </label>
          </li>
        ))}
      </ul>
      {!closed && !closing && <button onClick={() => setClosing(true)}>Uzatvoriť zbierku</button>}
      {closing && (
        <CloseCollectionDialog
          collection={c} surplus={s.surplus} funds={data.funds}
          onCancel={() => setClosing(false)}
          onDone={() => { setClosing(false); void reload() }}
        />
      )}
    </section>
  )
}
