import { useState } from 'react'
import { fundBalance } from '../domain/ledger'
import { formatEur } from '../domain/money'
import type { Tx } from '../domain/types'
import { ExpenseSheet } from './ExpenseSheet'
import { IncomeSheet } from './IncomeSheet'
import { ReceiptMark } from './ReceiptMark'
import { useData } from './useData'

export function Ledger() {
  const { data, reload } = useData()
  const [fundFilter, setFundFilter] = useState('')
  const [collFilter, setCollFilter] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [addingIncome, setAddingIncome] = useState(false)
  const [editing, setEditing] = useState<Tx | null>(null)
  const [editingIncome, setEditingIncome] = useState<Tx | null>(null)

  if (!data) return <p>Načítavam…</p>
  const studentName = (id: string | null) => data.students.find((s) => s.id === id)?.name
  const fundName = (id: string) => data.funds.find((f) => f.id === id)?.name ?? ''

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
            {t.source === 'manual'
              ? <button className="row-btn" onClick={() => (t.kind === 'expense' ? setEditing(t) : setEditingIncome(t))}>{content(t)}</button>
              : content(t)}
          </li>
        ))}
        {rows.length === 0 && <li className="empty">Zatiaľ žiadne pohyby.</li>}
      </ul>

      {addingIncome && <IncomeSheet onClose={() => setAddingIncome(false)} onSaved={() => void reload()} />}
      {editingIncome && <IncomeSheet income={editingIncome} onClose={() => setEditingIncome(null)} onSaved={() => void reload()} />}
      {editing && <ExpenseSheet expense={editing} onClose={() => setEditing(null)} onSaved={() => void reload()} />}
    </section>
  )
}
