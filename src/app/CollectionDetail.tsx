import { useState } from 'react'
import { collectionSummary } from '../domain/ledger'
import { formatEur } from '../domain/money'
import { CloseCollectionDialog } from './CloseCollectionDialog'
import { EditCollectionSheet } from './EditCollectionSheet'
import { PaymentBubbles } from './PaymentBubbles'
import { useData } from './useData'

export function CollectionDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const { data, reload } = useData()
  const [closing, setClosing] = useState(false)
  const [editing, setEditing] = useState(false)
  if (!data) return <p>Načítavam…</p>
  const c = data.collections.find((x) => x.id === id)
  if (!c) return <p>Zbierka sa nenašla.</p>
  const s = collectionSummary(c, data.txs)
  const closed = c.closedAt !== null
  const pct = s.expected > 0 ? Math.min(100, Math.round((s.collected / s.expected) * 100)) : 0
  const spentRows = data.txs.filter((t) => t.collectionId === c.id && t.kind === 'expense' && t.source === 'manual')

  return (
    <section aria-label={c.name}>
      <div className="head-row">
        <button className="ghost" onClick={onBack}>← Späť</button>
        {!closed && <button className="secondary" aria-label="Upraviť zbierku" onClick={() => setEditing(true)}>✏️</button>}
      </div>
      <h1>{c.name}{closed ? ' (uzatvorená)' : ''}</h1>
      <p className="muted">{formatEur(c.centsPerChild)} na dieťa</p>
      <div className="progress"><i style={{ width: `${pct}%` }} /></div>
      <p>
        Vyzbieralo sa {formatEur(s.collected)} z {formatEur(s.expected)}, chýba {s.missingIds.length}
      </p>
      <PaymentBubbles collection={c} txs={data.txs} students={data.students} onChanged={() => void reload()} />
      {spentRows.length > 0 && (
        <>
          <h2>Výdavky zbierky</h2>
          <ul>
            {spentRows.map((t) => (
              <li key={t.id}><span className="amount out">−{formatEur(t.cents)}</span><span className="grow">{t.description}</span><small>{t.date}</small></li>
            ))}
          </ul>
        </>
      )}
      {!closed && <button className="secondary" onClick={() => setClosing(true)}>Uzatvoriť zbierku</button>}
      {closing && (
        <CloseCollectionDialog
          collection={c} surplus={s.surplus} funds={data.funds}
          onCancel={() => setClosing(false)}
          onDone={() => { setClosing(false); void reload() }}
        />
      )}
      {editing && (
        <EditCollectionSheet
          collection={c} txs={data.txs} students={data.students} funds={data.funds}
          onClose={() => setEditing(false)}
          onSaved={() => void reload()}
          onDeleted={onBack}
        />
      )}
    </section>
  )
}
