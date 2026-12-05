import { useState } from 'react'
import { today } from '../domain/date'
import { collectionSummary } from '../domain/ledger'
import type { Collection, Student, Tx } from '../domain/types'
import { useRepo } from './RepoContext'

export function PaymentBubbles(props: {
  collection: Collection
  txs: Tx[]
  students: Student[]
  onChanged: () => void
  readOnly?: boolean
}) {
  const { collection: c, txs, students, onChanged, readOnly } = props
  const repo = useRepo()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const paid = collectionSummary(c, txs).paidIds
  const nameOf = (id: string) => students.find((s) => s.id === id)?.name ?? '?'
  const ids = [...c.studentIds].sort((a, b) => nameOf(a).localeCompare(nameOf(b), 'sk'))
  const closed = c.closedAt !== null

  async function toggle(studentId: string, isPaid: boolean) {
    if (busy) return
    if (isPaid && !window.confirm(`Zrušiť platbu od ${nameOf(studentId)}?`)) return
    setBusy(true)
    setError('')
    try {
      await repo.setPayment(c.id, studentId, !isPaid, today())
      onChanged()
    } catch (e) {
      setError(e instanceof Error && e.message === 'collection-closed' ? 'Zbierka je uzatvorená.' : 'Nepodarilo sa uložiť.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="bubbles">
        {ids.map((sid) => {
          const isPaid = paid.includes(sid)
          return (
            <button
              key={sid} type="button" className="bubble" aria-pressed={isPaid}
              disabled={closed || readOnly}
              onClick={() => void toggle(sid, isPaid)}
            >
              {nameOf(sid)}
            </button>
          )
        })}
      </div>
    </>
  )
}
