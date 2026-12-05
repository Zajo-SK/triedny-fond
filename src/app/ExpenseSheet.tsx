import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { resizeImage } from '../data/image'
import type { Receipt } from '../data/repo'
import { today } from '../domain/date'
import { centsToInput, formatEur, parseEuroInput } from '../domain/money'
import type { Tx } from '../domain/types'
import { useRepo } from './RepoContext'
import { Sheet } from './ui/Sheet'
import { useData } from './useData'

const LAST_FUND = 'lastFundId'

function previewUrl(f: File): string | null {
  return typeof URL.createObjectURL === 'function' ? URL.createObjectURL(f) : null
}

export function ExpenseSheet(props: {
  expense?: Tx
  initialFiles?: File[]
  onClose: () => void
  onSaved: () => void
}) {
  const { expense, initialFiles, onClose, onSaved } = props
  const repo = useRepo()
  const { data } = useData()
  const [amount, setAmount] = useState(expense ? centsToInput(expense.cents) : '')
  const [date, setDate] = useState(expense?.date ?? today())
  const [description, setDescription] = useState(expense?.description ?? '')
  const [fundId, setFundId] = useState(expense?.fundId ?? '')
  const [collectionId, setCollectionId] = useState(expense?.collectionId ?? '')
  const [files, setFiles] = useState<File[]>([])
  const [receipts, setReceipts] = useState<Receipt[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState<{ txId: string; files: File[] } | null>(null)

  useEffect(() => {
    if (initialFiles?.length) setFiles((f) => [...f, ...initialFiles])
  }, [initialFiles])

  useEffect(() => {
    if (expense) void repo.listReceipts(expense.id).then(setReceipts)
  }, [repo, expense])

  const previews = useMemo(() => files.map((f) => ({ f, url: previewUrl(f) })), [files])

  if (!data) return <Sheet title={expense ? 'Upraviť výdavok' : 'Nový výdavok'} onClose={onClose}><p>Načítavam…</p></Sheet>

  const remembered = localStorage.getItem(LAST_FUND)
  const defaultFund = data.funds.find((f) => f.id === remembered)?.id ?? data.funds[0].id
  const effectiveFund = fundId || defaultFund
  const openCollections = data.collections.filter((c) => !c.closedAt || c.id === expense?.collectionId)

  async function upload(txId: string, list: File[]): Promise<boolean> {
    const remaining = [...list]
    try {
      while (remaining.length) {
        await repo.addReceipt(txId, await resizeImage(remaining[0]))
        remaining.shift()
      }
      setPending(null)
      return true
    } catch {
      setPending({ txId, files: remaining })
      return false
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
      let txId: string
      if (expense) {
        await repo.updateExpense(expense.id, {
          cents, date, description: description.trim(), fundId: effectiveFund, collectionId: collectionId || null,
        })
        txId = expense.id
      } else {
        const tx = await repo.addExpense({
          fundId: effectiveFund, cents, date, description: description.trim(), collectionId: collectionId || null,
        })
        txId = tx.id
      }
      localStorage.setItem(LAST_FUND, effectiveFund)
      onSaved()
      if (await upload(txId, files)) onClose()
    } catch {
      setError('Výdavok sa nepodarilo uložiť, skús znova.')
    } finally {
      setBusy(false)
    }
  }

  async function retry() {
    if (!pending || busy) return
    setBusy(true)
    try {
      if (await upload(pending.txId, pending.files)) { onSaved(); onClose() }
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!expense) return
    if (!window.confirm(`Zmazať výdavok „${expense.description}" (${formatEur(expense.cents)})? Zmaže sa aj doklad.`)) return
    await repo.deleteExpense(expense.id)
    onSaved()
    onClose()
  }

  async function removeReceipt(id: string) {
    await repo.deleteReceipt(id)
    setReceipts((rs) => rs.filter((r) => r.id !== id))
  }

  const addFiles = (list: FileList | null) => setFiles((f) => [...f, ...Array.from(list ?? [])])

  if (pending) {
    return (
      <Sheet title={expense ? 'Upraviť výdavok' : 'Nový výdavok'} onClose={onClose}>
        <p role="status" className="error">Doklad sa nenahral, výdavok je uložený.</p>
        <button onClick={() => void retry()} disabled={busy}>Skúsiť znova</button>
      </Sheet>
    )
  }

  return (
    <Sheet title={expense ? 'Upraviť výdavok' : 'Nový výdavok'} onClose={onClose}>
      <form onSubmit={save}>
        <label>Suma<input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus /></label>
        <label>Popis<input value={description} onChange={(e) => setDescription(e.target.value)} /></label>
        <label>
          Fond
          <select value={effectiveFund} onChange={(e) => setFundId(e.target.value)}>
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
        <label>Dátum<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>

        <div className="thumbs">
          {receipts.map((r) => (
            <figure key={r.id}>
              <a href={r.url} target="_blank" rel="noreferrer"><img src={r.url} alt="Doklad" /></a>
              <button type="button" className="ghost" onClick={() => void removeReceipt(r.id)}>Odstrániť doklad</button>
            </figure>
          ))}
          {previews.map(({ f, url }, i) => (
            <figure key={i}>
              {url ? <img src={url} alt={f.name} /> : <span className="chip">{f.name}</span>}
              <button type="button" className="ghost" onClick={() => setFiles((fs) => fs.filter((_, j) => j !== i))}>Zrušiť fotku</button>
            </figure>
          ))}
        </div>
        <div className="row">
          <label className="button-like secondary">
            📷 Odfotiť doklad
            <input className="visually-hidden" type="file" accept="image/*" capture="environment" multiple onChange={(e) => { addFiles(e.target.files); e.target.value = '' }} />
          </label>
          <label className="button-like secondary">
            Z galérie
            <input className="visually-hidden" type="file" accept="image/*" multiple onChange={(e) => { addFiles(e.target.files); e.target.value = '' }} />
          </label>
        </div>

        {error && <p role="alert" className="error">{error}</p>}
        <button type="submit" disabled={busy}>{expense ? 'Uložiť zmeny' : 'Uložiť výdavok'}</button>
        {expense && <button type="button" className="danger" onClick={() => void remove()}>Zmazať výdavok</button>}
      </form>
    </Sheet>
  )
}
