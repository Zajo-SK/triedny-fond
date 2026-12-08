import type { Student, Tx } from './types'

export type StatementRow = {
  id: string
  date: string
  description: string
  income: number
  expense: number
  balance: number
}

export type Statement = {
  fundId: string
  from: string
  to: string
  opening: number
  rows: StatementRow[]
  totalIncome: number
  totalExpense: number
  closing: number
}

/** Chronological statement of one fund. `from`/`to` (YYYY-MM-DD, inclusive) may be empty = unbounded.
 *  Movements before `from` are folded into the opening balance, so the running balance is always true. */
export function buildStatement(txs: Tx[], students: Student[], fundId: string, from: string, to: string): Statement {
  const signed = (t: Tx) => (t.kind === 'income' ? t.cents : -t.cents)
  const mine = txs.filter((t) => t.fundId === fundId)
  const opening = from ? mine.filter((t) => t.date < from).reduce((a, t) => a + signed(t), 0) : 0
  const inRange = mine
    .filter((t) => (!from || t.date >= from) && (!to || t.date <= to))
    .map((t, i) => ({ t, i }))
    .sort((a, b) => a.t.date.localeCompare(b.t.date) || a.i - b.i)
    .map(({ t }) => t)

  let balance = opening
  let totalIncome = 0
  let totalExpense = 0
  const rows = inRange.map((t) => {
    balance += signed(t)
    if (t.kind === 'income') totalIncome += t.cents
    else totalExpense += t.cents
    const name = students.find((s) => s.id === t.studentId)?.name
    return {
      id: t.id,
      date: t.date,
      description: name ? `${t.description} (${name})` : t.description,
      income: t.kind === 'income' ? t.cents : 0,
      expense: t.kind === 'expense' ? t.cents : 0,
      balance,
    }
  })
  return { fundId, from, to, opening, rows, totalIncome, totalExpense, closing: balance }
}

/** 2026-12-04 -> 4. 12. 2026 */
export function formatDateSk(iso: string): string {
  const [y, m, d] = iso.split('-')
  return `${Number(d)}. ${Number(m)}. ${y}`
}
