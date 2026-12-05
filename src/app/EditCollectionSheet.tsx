import { useState, type FormEvent } from 'react'
import { centsToInput, parseEuroInput } from '../domain/money'
import type { Collection, Fund, Student, Tx } from '../domain/types'
import { useRepo } from './RepoContext'
import { Sheet } from './ui/Sheet'

const MESSAGES: Record<string, string> = {
  'collection-closed': 'Zbierka je uzatvorená, nedá sa upraviť.',
  'has-payments': 'Sumu a fond nemožno zmeniť, kým niekto zaplatil.',
  'student-paid': 'Dieťa, ktoré už zaplatilo, nemožno odobrať.',
  invalid: 'Skontroluj názov, sumu a aspoň jedno dieťa.',
  'has-transactions': 'Zbierku nejde zmazať, má platby, výdavky alebo presun. Uzatvor ju.',
}
const messageOf = (e: unknown) => MESSAGES[e instanceof Error ? e.message : ''] ?? 'Nepodarilo sa uložiť, skús znova.'

export function EditCollectionSheet(props: {
  collection: Collection
  txs: Tx[]
  students: Student[]
  funds: Fund[]
  onClose: () => void
  onSaved: () => void
  onDeleted: () => void
}) {
  const { collection: c, txs, students, funds } = props
  const repo = useRepo()
  const mine = txs.filter((t) => t.collectionId === c.id)
  const paidIds = mine.filter((t) => t.source === 'payment').map((t) => t.studentId)
  const hasPayments = paidIds.length > 0
  const [name, setName] = useState(c.name)
  const [amount, setAmount] = useState(centsToInput(c.centsPerChild))
  const [fundId, setFundId] = useState(c.fundId)
  const [selected, setSelected] = useState<string[]>(c.studentIds)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const choices = students.filter((s) => !s.archived || c.studentIds.includes(s.id))

  async function save(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    const cents = parseEuroInput(amount)
    if (!name.trim()) { setError('Zadaj názov zbierky'); return }
    if (cents === null) { setError('Zadaj platnú sumu, napr. 7,50'); return }
    if (selected.length === 0) { setError('Vyber aspoň jedného žiaka'); return }
    setError('')
    setBusy(true)
    try {
      await repo.updateCollection(c.id, { name: name.trim(), centsPerChild: cents, fundId, studentIds: selected })
      props.onSaved()
      props.onClose()
    } catch (err) {
      setError(messageOf(err))
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (busy) return
    if (mine.length > 0) { setError(MESSAGES['has-transactions']); return }
    if (!window.confirm(`Zmazať zbierku „${c.name}"? Nedá sa to vrátiť.`)) return
    setBusy(true)
    try {
      await repo.deleteCollection(c.id)
      props.onDeleted()
    } catch (err) {
      setError(messageOf(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet title="Upraviť zbierku" onClose={props.onClose}>
      <form onSubmit={save}>
        <label>Názov<input value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label>Suma na dieťa<input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} disabled={hasPayments} /></label>
        <label>
          Fond
          <select value={fundId} onChange={(e) => setFundId(e.target.value)} disabled={hasPayments}>
            {funds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </label>
        {hasPayments && <p className="muted">Sumu a fond nemožno zmeniť, kým niekto zaplatil.</p>}
        <fieldset>
          <legend>Zúčastnení žiaci</legend>
          {choices.map((s) => (
            <label key={s.id}>
              <input
                type="checkbox"
                checked={selected.includes(s.id)}
                disabled={paidIds.includes(s.id)}
                onChange={(e) => setSelected(e.target.checked ? [...selected, s.id] : selected.filter((x) => x !== s.id))}
              />
              {s.name}
            </label>
          ))}
        </fieldset>
        {error && <p role="alert" className="error">{error}</p>}
        <button type="submit" disabled={busy}>Uložiť zmeny</button>
        <button type="button" className="danger" onClick={() => void remove()}>Zmazať zbierku</button>
      </form>
    </Sheet>
  )
}
