import { useState, type FormEvent } from 'react'
import { today } from '../domain/date'
import { centsToInput, formatEur, parseEuroInput } from '../domain/money'
import type { Tx } from '../domain/types'
import { useRepo } from './RepoContext'
import { Sheet } from './ui/Sheet'
import { useData } from './useData'

export function IncomeSheet(props: { income?: Tx; onClose: () => void; onSaved: () => void }) {
  const { income, onClose, onSaved } = props
  const repo = useRepo()
  const { data } = useData()
  const [amount, setAmount] = useState(income ? centsToInput(income.cents) : '')
  const [date, setDate] = useState(income?.date ?? today())
  const [studentId, setStudentId] = useState(income?.studentId ?? '')
  const [note, setNote] = useState(income?.description ?? '')
  const [fundId, setFundId] = useState(income?.fundId ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const title = income ? 'Upraviť príjem' : 'Nový príjem'
  if (!data) return <Sheet title={title} onClose={onClose}><p>Načítavam…</p></Sheet>
  const studentName = (id: string) => data.students.find((s) => s.id === id)?.name

  async function save(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    const cents = parseEuroInput(amount)
    if (cents === null) { setError('Zadaj platnú sumu, napr. 20'); return }
    if (!date) { setError('Zadaj dátum'); return }
    setError('')
    setBusy(true)
    try {
      const values = {
        fundId: fundId || data!.funds[0].id, cents, date,
        description: note.trim() || (studentId && studentName(studentId)) || 'Príjem',
        studentId: studentId || null,
      }
      if (income) await repo.updateIncome(income.id, values)
      else await repo.addIncome(values)
      onSaved()
      onClose()
    } catch {
      setError('Príjem sa nepodarilo uložiť, skús znova.')
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!income || busy) return
    if (!window.confirm(`Zmazať príjem „${income.description}" (${formatEur(income.cents)})?`)) return
    setBusy(true)
    try {
      await repo.deleteIncome(income.id)
      onSaved()
      onClose()
    } catch {
      setError('Príjem sa nepodarilo zmazať, skús znova.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet title={title} onClose={onClose}>
      <form onSubmit={save}>
        <label>Suma príjmu<input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus /></label>
        <label>Dátum príjmu<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label>
          Od koho
          <select value={studentId} onChange={(e) => setStudentId(e.target.value)}>
            <option value="">— iné —</option>
            {data.students.filter((s) => !s.archived || s.id === income?.studentId).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label>Poznámka<input value={note} onChange={(e) => setNote(e.target.value)} /></label>
        <label>
          Do fondu
          <select value={fundId || data.funds[0]?.id} onChange={(e) => setFundId(e.target.value)}>
            {data.funds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </label>
        {error && <p role="alert" className="error">{error}</p>}
        <button type="submit" disabled={busy}>{income ? 'Uložiť príjem' : 'Pridať príjem'}</button>
        {income && <button type="button" className="danger" disabled={busy} onClick={() => void remove()}>Zmazať príjem</button>}
      </form>
    </Sheet>
  )
}
