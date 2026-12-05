import { useState } from 'react'
import { collectionSummary } from '../domain/ledger'
import { formatEur } from '../domain/money'
import { CloseCollectionDialog } from './CloseCollectionDialog'
import { PaymentBubbles } from './PaymentBubbles'
import { useData } from './useData'

export function CollectionDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const { data, reload } = useData()
  const [closing, setClosing] = useState(false)
  if (!data) return <p>Načítavam…</p>
  const c = data.collections.find((x) => x.id === id)
  if (!c) return <p>Zbierka sa nenašla.</p>
  const s = collectionSummary(c, data.txs)
  const closed = c.closedAt !== null

  return (
    <section aria-label={c.name}>
      <button onClick={onBack}>← Späť</button>
      <h1>{c.name}{closed ? ' (uzatvorená)' : ''}</h1>
      <p>{formatEur(c.centsPerChild)} na dieťa</p>
      <p>
        Vyzbieralo sa {formatEur(s.collected)} z {formatEur(s.expected)}, chýba {s.missingIds.length}
      </p>
      <PaymentBubbles collection={c} txs={data.txs} students={data.students} onChanged={() => void reload()} />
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
