import { collectionSummary, fundBalance, perChild } from '../domain/ledger'
import { formatEur } from '../domain/money'
import { useData } from './useData'

function perChildText(totalCents: number, count: number): string {
  const p = perChild(totalCents, count)
  return p === null ? '–' : `${formatEur(p)} na dieťa (${formatEur(totalCents)} ÷ ${count} detí)`
}

export function Overview() {
  const { data } = useData()
  if (!data) return <p>Načítavam…</p>
  const active = data.students.filter((s) => !s.archived).length

  return (
    <section aria-label="Prehľad">
      <h1>Prehľad</h1>
      {data.funds.map((f) => {
        const spent = data.txs
          .filter((t) => t.fundId === f.id && t.kind === 'expense' && t.source !== 'transfer')
          .reduce((a, t) => a + t.cents, 0)
        return (
          <div key={f.id} role="group" aria-label={`Fond ${f.name}`}>
            <h2>{f.name}</h2>
            <p>Zostatok: {formatEur(fundBalance(data.txs, f.id))}</p>
            <p>Výdavky: {formatEur(spent)}</p>
            <p>Výdavky na dieťa: {perChildText(spent, active)}</p>
          </div>
        )
      })}
      <h2>Zbierky</h2>
      {data.collections.map((c) => {
        const s = collectionSummary(c, data.txs)
        return (
          <div key={c.id} role="group" aria-label={`Zbierka ${c.name}`}>
            <h3>{c.name}{c.closedAt ? ' (uzatvorená)' : ''}</h3>
            <p>Vyzbieralo sa {formatEur(s.collected)} z {formatEur(s.expected)}</p>
            <p>Výdavky: {formatEur(s.spent)}</p>
            <p>Výdavky na dieťa: {perChildText(s.spent, c.studentIds.length)}</p>
          </div>
        )
      })}
    </section>
  )
}
