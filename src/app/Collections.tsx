import { useState, type FormEvent } from 'react'
import { collectionSummary } from '../domain/ledger'
import { formatEur, parseEuroInput } from '../domain/money'
import { CollectionDetail } from './CollectionDetail'
import { useRepo } from './RepoContext'
import { useData } from './useData'

export function Collections({ initialOpenId = null }: { initialOpenId?: string | null }) {
  const repo = useRepo()
  const { data, reload } = useData()
  const [openId, setOpenId] = useState<string | null>(initialOpenId)
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const [fundId, setFundId] = useState('')
  const [excluded, setExcluded] = useState<string[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (openId) {
    return <CollectionDetail id={openId} onBack={() => { setOpenId(null); void reload() }} />
  }
  if (!data) return <p>Načítavam…</p>

  const active = data.students.filter((s) => !s.archived)

  async function create(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    const cents = parseEuroInput(amount)
    if (!name.trim()) { setError('Zadaj názov zbierky'); return }
    if (cents === null) { setError('Zadaj platnú sumu, napr. 7,50'); return }
    const studentIds = active.filter((s) => !excluded.includes(s.id)).map((s) => s.id)
    if (studentIds.length === 0) { setError('Vyber aspoň jedného žiaka'); return }
    setError('')
    setBusy(true)
    try {
      await repo.createCollection({
        name: name.trim(), centsPerChild: cents, fundId: fundId || data!.funds[1].id, studentIds,
      })
      setName(''); setAmount(''); setExcluded([])
      await reload()
    } catch {
      setError('Zbierku sa nepodarilo založiť, skús znova.')
    } finally {
      setBusy(false)
    }
  }

  const open = data.collections.filter((c) => !c.closedAt)
  const closed = data.collections.filter((c) => c.closedAt)
  const row = (c: (typeof data.collections)[number]) => {
    const s = collectionSummary(c, data.txs)
    return (
      <li key={c.id}>
        <button onClick={() => setOpenId(c.id)}>
          {c.name} – {formatEur(s.collected)} z {formatEur(s.expected)}
        </button>
      </li>
    )
  }

  return (
    <section aria-label="Zbierky">
      <h1>Zbierky</h1>
      <form onSubmit={create}>
        <label>Názov zbierky<input value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label>Suma na dieťa<input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
        <label>
          Fond
          <select value={fundId || data.funds[1]?.id} onChange={(e) => setFundId(e.target.value)}>
            {data.funds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </label>
        <fieldset>
          <legend>Zúčastnení žiaci</legend>
          {active.map((s) => (
            <label key={s.id}>
              <input
                type="checkbox"
                checked={!excluded.includes(s.id)}
                onChange={(e) => setExcluded(e.target.checked ? excluded.filter((x) => x !== s.id) : [...excluded, s.id])}
              />
              {s.name}
            </label>
          ))}
        </fieldset>
        {error && <p role="alert" className="error">{error}</p>}
        <button type="submit" disabled={busy}>Založiť zbierku</button>
      </form>
      <h2>Otvorené</h2>
      <ul>{open.map(row)}</ul>
      {closed.length > 0 && (<><h2>Uzatvorené</h2><ul>{closed.map(row)}</ul></>)}
    </section>
  )
}
