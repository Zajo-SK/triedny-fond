import { useEffect, useState, type FormEvent } from 'react'
import { today } from '../domain/date'
import { fundBalance } from '../domain/ledger'
import { formatEur, parseEuroInput } from '../domain/money'
import type { Tx } from '../domain/types'
import { ExpenseSheet } from './ExpenseSheet'
import { useRepo } from './RepoContext'
import { Sheet } from './ui/Sheet'
import { useData } from './useData'

function ReceiptMark({ txId }: { txId: string }) {
  const repo = useRepo()
  const [has, setHas] = useState(false)
  useEffect(() => { void repo.listReceipts(txId).then((r) => setHas(r.length > 0)) }, [repo, txId])
  return has ? <span aria-label="Má doklad" role="img">📎</span> : null
}

export function Ledger() {
  const repo = useRepo()
  const { data, reload } = useData()
  const [fundFilter, setFundFilter] = useState('')
  const [collFilter, setCollFilter] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(today())
  const [studentId, setStudentId] = useState('')
  const [note, setNote] = useState('')
  const [incomeFund, setIncomeFund] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [addingIncome, setAddingIncome] = useState(false)
  const [editing, setEditing] = useState<Tx | null>(null)

  if (!data) return <p>Načítavam…</p>
  const studentName = (id: string | null) => data.students.find((s) => s.id === id)?.name
  const fundName = (id: string) => data.funds.find((f) => f.id === id)?.name ?? ''

  async function addIncome(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    const cents = parseEuroInput(amount)
    if (cents === null) { setError('Zadaj platnú sumu, napr. 20'); return }
    if (!date) { setError('Zadaj dátum'); return }
    setError('')
    setBusy(true)
    try {
      await repo.addIncome({
        fundId: incomeFund || data!.funds[0].id, cents, date,
        description: note.trim() || studentName(studentId || null) || 'Príjem',
        studentId: studentId || null,
      })
      setAmount(''); setNote(''); setStudentId('')
      setAddingIncome(false)
      await reload()
    } catch {
      setError('Príjem sa nepodarilo uložiť, skús znova.')
    } finally {
      setBusy(false)
    }
  }

  const rows = data.txs
    .filter((t) => (!fundFilter || t.fundId === fundFilter)
      && (!collFilter || t.collectionId === collFilter)
      && (!from || t.date >= from) && (!to || t.date <= to))
    .sort((a, b) => b.date.localeCompare(a.date))

  const label = (t: Tx) => `${t.description}${studentName(t.studentId) ? ` (${studentName(t.studentId)})` : ''}`
  const content = (t: Tx) => (
    <>
      <span className={`amount ${t.kind === 'income' ? 'in' : 'out'}`}>{t.kind === 'income' ? '+' : '−'}{formatEur(t.cents)}</span>
      <span className="grow">{label(t)} {t.kind === 'expense' && t.source === 'manual' && <ReceiptMark txId={t.id} />}</span>
      <small>{t.date} · {fundName(t.fundId)}</small>
    </>
  )

  return (
    <section aria-label="Fondy">
      <div className="funds">
        {data.funds.map((f, i) => (
          <div key={f.id} role="group" aria-label={`Zostatok ${f.name}`} className={`fund-card ${i === 0 ? 'tr' : 'te'}`}>
            <span>{f.name}</span> <strong>{formatEur(fundBalance(data.txs, f.id))}</strong>
          </div>
        ))}
      </div>

      <div className="head-row">
        <h2>Pohyby</h2>
        <button className="secondary" onClick={() => setAddingIncome(true)}>＋ Príjem</button>
      </div>
      <div className="filters">
        <label>Filter fond
          <select value={fundFilter} onChange={(e) => setFundFilter(e.target.value)}>
            <option value="">všetky</option>
            {data.funds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </label>
        <label>Filter zbierka
          <select value={collFilter} onChange={(e) => setCollFilter(e.target.value)}>
            <option value="">všetky</option>
            {data.collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label>Od<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label>Do<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
      </div>
      <ul aria-label="Pohyby">
        {rows.map((t) => (
          <li key={t.id}>
            {t.kind === 'expense' && t.source === 'manual'
              ? <button className="row-btn" onClick={() => setEditing(t)}>{content(t)}</button>
              : content(t)}
          </li>
        ))}
        {rows.length === 0 && <li className="empty">Zatiaľ žiadne pohyby.</li>}
      </ul>

      {addingIncome && (
        <Sheet title="Nový príjem" onClose={() => setAddingIncome(false)}>
          <form onSubmit={addIncome}>
            <label>Suma príjmu<input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus /></label>
            <label>Dátum príjmu<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
            <label>
              Od koho
              <select value={studentId} onChange={(e) => setStudentId(e.target.value)}>
                <option value="">— iné —</option>
                {data.students.filter((s) => !s.archived).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
            <label>Poznámka<input value={note} onChange={(e) => setNote(e.target.value)} /></label>
            <label>
              Do fondu
              <select value={incomeFund || data.funds[0]?.id} onChange={(e) => setIncomeFund(e.target.value)}>
                {data.funds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </label>
            {error && <p role="alert" className="error">{error}</p>}
            <button type="submit" disabled={busy}>Pridať príjem</button>
          </form>
        </Sheet>
      )}
      {editing && <ExpenseSheet expense={editing} onClose={() => setEditing(null)} onSaved={() => void reload()} />}
    </section>
  )
}
