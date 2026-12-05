import { useState } from 'react'
import { today } from '../domain/date'
import { centsToInput, formatEur, parseEuroInput } from '../domain/money'
import type { Collection, Fund } from '../domain/types'
import { useRepo } from './RepoContext'
import { Sheet } from './ui/Sheet'

export function CloseCollectionDialog(props: {
  collection: Collection
  surplus: number
  funds: Fund[]
  onDone: () => void
  onCancel: () => void
}) {
  const { collection: c, surplus, funds } = props
  const repo = useRepo()
  const targets = funds.filter((f) => f.id !== c.fundId)
  const [amount, setAmount] = useState(centsToInput(Math.max(surplus, 0)))
  const [toFund, setToFund] = useState(targets[0]?.id ?? '')
  const [error, setError] = useState('')

  async function run(transfer: { toFundId: string; cents: number; date: string } | null, message: string) {
    if (!window.confirm(message)) return
    try {
      await repo.closeCollection(c.id, transfer, today())
      props.onDone()
    } catch (e) {
      setError(`Nepodarilo sa uzatvoriť (${e instanceof Error ? e.message : 'chyba'}).`)
    }
  }

  function transfer() {
    const cents = parseEuroInput(amount)
    if (cents === null) { setError('Zadaj platnú sumu, napr. 10,00'); return }
    if (cents > surplus) { setError('Suma presahuje zvyšok zbierky'); return }
    setError('')
    const target = funds.find((f) => f.id === toFund)?.name ?? ''
    void run(
      { toFundId: toFund, cents, date: today() },
      `Uzatvoriť zbierku „${c.name}" a presunúť ${formatEur(cents)} do fondu ${target}? Zbierku už nepôjde otvoriť.`,
    )
  }

  return (
    <Sheet title="Uzatvorenie zbierky" onClose={props.onCancel}>
      <p>Zvyšok zbierky: {formatEur(surplus)}</p>
      {surplus > 0 && (
        <>
          <label>Suma presunu<input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
          <label>
            Presunúť do fondu
            <select value={toFund} onChange={(e) => setToFund(e.target.value)}>
              {targets.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          </label>
          <button onClick={transfer}>Uzatvoriť a presunúť</button>
        </>
      )}
      <button onClick={() => void run(null, `Uzatvoriť zbierku „${c.name}" bez presunu? Zbierku už nepôjde otvoriť.`)}>
        Uzatvoriť bez presunu
      </button>
      <button onClick={props.onCancel}>Zrušiť</button>
      {error && <p role="alert" className="error">{error}</p>}
    </Sheet>
  )
}
