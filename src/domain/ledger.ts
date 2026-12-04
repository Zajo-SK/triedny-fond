import type { Collection, Student, Tx } from './types'

const sum = (txs: Tx[]) => txs.reduce((a, t) => a + t.cents, 0)

export function fundBalance(txs: Tx[], fundId: string): number {
  return txs
    .filter((t) => t.fundId === fundId)
    .reduce((a, t) => a + (t.kind === 'income' ? t.cents : -t.cents), 0)
}

export function perChild(totalCents: number, count: number): number | null {
  return count > 0 ? Math.round(totalCents / count) : null
}

export function collectionSummary(c: Collection, txs: Tx[]) {
  const mine = txs.filter((t) => t.collectionId === c.id)
  const payments = mine.filter((t) => t.source === 'payment' && t.kind === 'income')
  const paidIds = payments.map((t) => t.studentId).filter((s): s is string => s !== null)
  const spent = sum(mine.filter((t) => t.kind === 'expense' && t.source !== 'transfer'))
  const collected = sum(payments)
  return {
    collected,
    expected: c.studentIds.length * c.centsPerChild,
    paidIds,
    missingIds: c.studentIds.filter((s) => !paidIds.includes(s)),
    spent,
    surplus: collected - spent,
  }
}

export function fundExpensePerChild(txs: Tx[], fundId: string, students: Student[]): number | null {
  const spent = sum(txs.filter((t) => t.fundId === fundId && t.kind === 'expense' && t.source !== 'transfer'))
  return perChild(spent, students.filter((s) => !s.archived).length)
}

export function collectionExpensePerChild(c: Collection, txs: Tx[]): number | null {
  return perChild(collectionSummary(c, txs).spent, c.studentIds.length)
}
