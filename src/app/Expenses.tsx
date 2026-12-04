import { useEffect, useState, type FormEvent } from 'react'
import { resizeImage } from '../data/image'
import type { Receipt } from '../data/repo'
import { today } from '../domain/date'
import { formatEur, parseEuroInput } from '../domain/money'
import type { Tx } from '../domain/types'
import { useRepo } from './RepoContext'
import { useData } from './useData'

function ExpenseRow({ tx, fundName, onDelete }: { tx: Tx; fundName: string; onDelete: () => void }) {
  const repo = useRepo()
  const [receipts, setReceipts] = useState<Receipt[]>([])
  useEffect(() => { void repo.listReceipts(tx.id).then(setReceipts) }, [repo, tx.id])
  return (
    <li>
      <strong>{formatEur(tx.cents)}</strong> {tx.date} – {tx.description} ({fundName})
      {receipts.map((r) => (
        <a key={r.id} href={r.url} target="_blank" rel="noreferrer"><img src={r.url} alt="Doklad" width={48} /></a>
      ))}
      <button aria-label={`Zmazať ${tx.description}`} onClick={onDelete}>Zmazať</button>
    </li>
  )
}

export function Expenses() {
  const repo = useRepo()
  const { data, reload } = useData()
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(today())
  const [description, setDescription] = useState('')
  const [fundId, setFundId] = useState('')
  const [collectionId, setCollectionId] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [fileKey, setFileKey] = useState(0)
  const [error, setError] = useState('')
  const [pending, setPending] = useState<{ txId: string; files: File[] } | null>(null)
  const [busy, setBusy] = useState(false)

  if (!data) return <p>Načítavam…</p>
  const openCollections = data.collections.filter((c) => !c.closedAt)

  async function upload(txId: string, list: File[]) {
    const remaining = [...list]
    try {
      while (remaining.length) {
        await repo.addReceipt(txId, await resizeImage(remaining[0]))
        remaining.shift()
      }
      setPending(null)
    } catch {
      setPending({ txId, files: remaining })
    }
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    const cents = parseEuroInput(amount)
    if (cents === null) { setError('Zadaj platnú sumu, napr. 12,40'); return }
    if (!description.trim()) { setError('Zadaj popis'); return }
    if (!date) { setError('Zadaj dátum'); return }
    setError('')
    setBusy(true)
    try {
      const tx = await repo.addExpense({
        fundId: fundId || data!.funds[0].id, cents, date, description: description.trim(),
        collectionId: collectionId || null,
      })
      setAmount(''); setDescription(''); setFiles([]); setFileKey((k) => k + 1)
      if (files.length) await upload(tx.id, files)
      await reload()
    } catch {
      setError('Výdavok sa nepodarilo uložiť, skús znova.')
    } finally {
      setBusy(false)
    }
  }

  async function remove(tx: Tx) {
    if (!window.confirm(`Zmazať výdavok „${tx.description}" (${formatEur(tx.cents)})? Zmaže sa aj doklad.`)) return
    await repo.deleteExpense(tx.id)
    await reload()
  }

  const expenses = data.txs
    .filter((t) => t.kind === 'expense' && t.source === 'manual')
    .sort((a, b) => b.date.localeCompare(a.date))
  const fundName = (id: string) => data.funds.find((f) => f.id === id)?.name ?? ''

  return (
    <section aria-label="Výdavky">
      <h1>Výdavky</h1>
      <form onSubmit={save}>
        <label>Suma<input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
        <label>Dátum<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label>Popis<input value={description} onChange={(e) => setDescription(e.target.value)} /></label>
        <label>
          Fond
          <select value={fundId || data.funds[0]?.id} onChange={(e) => setFundId(e.target.value)}>
            {data.funds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </label>
        <label>
          Zbierka
          <select value={collectionId} onChange={(e) => {
            setCollectionId(e.target.value)
            const c = data.collections.find((x) => x.id === e.target.value)
            if (c) setFundId(c.fundId)
          }}>
            <option value="">— bez zbierky —</option>
            {openCollections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label>
          Fotka dokladu
          <input key={fileKey} type="file" accept="image/*" capture="environment" multiple
            onChange={(e) => setFiles(Array.from(e.target.files ?? []))} />
        </label>
        {error && <p role="alert" className="error">{error}</p>}
        <button type="submit" disabled={busy}>Uložiť výdavok</button>
      </form>
      {pending && (
        <p role="status" className="error">
          Doklad sa nenahral, výdavok je uložený.{' '}
          <button onClick={() => void upload(pending.txId, pending.files).then(reload)}>Skúsiť znova</button>
        </p>
      )}
      <ul>
        {expenses.map((t) => (
          <ExpenseRow key={t.id} tx={t} fundName={fundName(t.fundId)} onDelete={() => remove(t)} />
        ))}
      </ul>
    </section>
  )
}
