import {
  collectionExpensePerChild,
  collectionSummary,
  fundBalance,
  fundExpensePerChild,
  perChild,
} from '../../src/domain/ledger'
import type { Collection, Student, Tx } from '../../src/domain/types'

let n = 0
const tx = (p: Partial<Tx>): Tx => ({
  id: `t${n++}`, fundId: 'tr', kind: 'income', cents: 100, date: '2026-12-04',
  description: '', studentId: null, collectionId: null, source: 'manual', transferId: null, ...p,
})
const ids = (k: number) => Array.from({ length: k }, (_, i) => `s${i}`)
const coll = (studentIds: string[]): Collection => ({
  id: 'c1', name: 'Výlet', centsPerChild: 750, fundId: 'te', closedAt: null, createdAt: '2026-12-01T00:00:00Z', studentIds,
})
const payments = (studentIds: string[]) =>
  studentIds.map((s) => tx({ fundId: 'te', cents: 750, studentId: s, collectionId: 'c1', source: 'payment' }))

test('spec example: 20 kids pay 7,50, spend 7,00 each -> surplus 10,00 €', () => {
  const kids = ids(20)
  const txs = [...payments(kids), tx({ fundId: 'te', kind: 'expense', cents: 14000, collectionId: 'c1' })]
  const s = collectionSummary(coll(kids), txs)
  expect(s.collected).toBe(15000)
  expect(s.expected).toBe(15000)
  expect(s.spent).toBe(14000)
  expect(s.surplus).toBe(1000)
  expect(s.missingIds).toEqual([])
})

test('half class: expected counts only participants', () => {
  const s = collectionSummary(coll(ids(10)), payments(ids(4)))
  expect(s.expected).toBe(10 * 750)
  expect(s.paidIds).toHaveLength(4)
  expect(s.missingIds).toHaveLength(6)
})

test('paid student stays in paidIds even if no longer in a list of actives', () => {
  const s = collectionSummary(coll(['a']), payments(['a']))
  expect(s.paidIds).toEqual(['a'])
})

test('perChild rounds to cents and guards zero', () => {
  expect(perChild(14000, 20)).toBe(700)
  expect(perChild(100, 3)).toBe(33)
  expect(perChild(100, 0)).toBeNull()
})

test('fundBalance includes transfers on both sides', () => {
  const txs = [
    tx({ fundId: 'te', cents: 15000 }),
    tx({ fundId: 'te', kind: 'expense', cents: 14000 }),
    tx({ fundId: 'te', kind: 'expense', cents: 1000, source: 'transfer', transferId: 'x' }),
    tx({ fundId: 'tr', cents: 1000, source: 'transfer', transferId: 'x' }),
  ]
  expect(fundBalance(txs, 'te')).toBe(0)
  expect(fundBalance(txs, 'tr')).toBe(1000)
})

test('expense per child ignores transfers, divides by active students', () => {
  const students: Student[] = [
    { id: 'a', name: 'A', archived: false },
    { id: 'b', name: 'B', archived: false },
    { id: 'c', name: 'C', archived: true },
  ]
  const txs = [
    tx({ fundId: 'tr', kind: 'expense', cents: 1000 }),
    tx({ fundId: 'tr', kind: 'expense', cents: 5000, source: 'transfer', transferId: 'x' }),
  ]
  expect(fundExpensePerChild(txs, 'tr', students)).toBe(500)
  expect(fundExpensePerChild(txs, 'tr', [])).toBeNull()
})

test('collectionExpensePerChild uses participants and is null for none', () => {
  const txs = [tx({ fundId: 'te', kind: 'expense', cents: 14000, collectionId: 'c1' })]
  expect(collectionExpensePerChild(coll(ids(20)), txs)).toBe(700)
  expect(collectionExpensePerChild(coll([]), txs)).toBeNull()
})
