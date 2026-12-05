import { collectionSummary, fundBalance } from '../domain/ledger'
import { formatEur } from '../domain/money'
import type { Tx } from '../domain/types'
import { PaymentBubbles } from './PaymentBubbles'
import { ReceiptMark } from './ReceiptMark'
import { useData } from './useData'

export function Home({ onOpenCollection }: { onOpenCollection: (id: string) => void }) {
  const { data, reload } = useData()
  if (!data) return <p>Načítavam…</p>

  const open = data.collections
    .map((c, i) => ({ c, i }))
    .filter(({ c }) => !c.closedAt)
    .sort((a, b) => b.c.createdAt.localeCompare(a.c.createdAt) || b.i - a.i)
    .map(({ c }) => c)
  const main = open[0]
  const others = open.slice(1)
  const s = main ? collectionSummary(main, data.txs) : null
  const pct = s && s.expected > 0 ? Math.min(100, Math.round((s.collected / s.expected) * 100)) : 0

  const recent = data.txs
    .map((t, i) => ({ t, i }))
    .sort((a, b) => b.t.date.localeCompare(a.t.date) || b.i - a.i)
    .slice(0, 5)
    .map(({ t }) => t)
  const studentName = (id: string | null) => data.students.find((x) => x.id === id)?.name
  const label = (t: Tx) => `${t.description}${studentName(t.studentId) ? ` (${studentName(t.studentId)})` : ''}`

  return (
    <section aria-label="Domov">
      <h1>Domov</h1>
      <div className="funds">
        {data.funds.map((f, i) => (
          <div key={f.id} role="group" aria-label={`Zostatok ${f.name}`} className={`fund-card ${i === 0 ? 'tr' : 'te'}`}>
            <span>{f.name}</span> <strong>{formatEur(fundBalance(data.txs, f.id))}</strong>
          </div>
        ))}
      </div>

      {main && s ? (
        <div className="card main-collection">
          <div className="row">
            <h3>{main.name} · {formatEur(main.centsPerChild)}</h3>
            <button className="ghost" onClick={() => onOpenCollection(main.id)}>Detail</button>
          </div>
          <div className="progress"><i style={{ width: `${pct}%` }} /></div>
          <p className="muted">Vyzbieralo sa {formatEur(s.collected)} z {formatEur(s.expected)}, chýba {s.missingIds.length}</p>
          <PaymentBubbles collection={main} txs={data.txs} students={data.students} onChanged={() => void reload()} />
        </div>
      ) : (
        <div className="card empty">
          <p>Žiadna otvorená zbierka</p>
          <small>Založ ju v záložke Zbierky.</small>
        </div>
      )}

      {others.length > 0 && (
        <>
          <h2>Ďalšie zbierky</h2>
          <ul>
            {others.map((c) => {
              const cs = collectionSummary(c, data.txs)
              return (
                <li key={c.id}>
                  <button onClick={() => onOpenCollection(c.id)}>{c.name} – {formatEur(cs.collected)} z {formatEur(cs.expected)}</button>
                </li>
              )
            })}
          </ul>
        </>
      )}

      <h2>Posledné pohyby</h2>
      <ul aria-label="Posledné pohyby">
        {recent.map((t) => (
          <li key={t.id}>
            <span className={`amount ${t.kind === 'income' ? 'in' : 'out'}`}>{t.kind === 'income' ? '+' : '−'}{formatEur(t.cents)}</span>
            <span className="grow">{label(t)} {t.kind === 'expense' && t.source === 'manual' && <ReceiptMark txId={t.id} />}</span>
            <small>{t.date}</small>
          </li>
        ))}
        {recent.length === 0 && <li className="empty">Zatiaľ žiadne pohyby.</li>}
      </ul>
    </section>
  )
}
