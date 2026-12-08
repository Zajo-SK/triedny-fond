import { buildStatement, formatDateSk } from '../../src/domain/statement'
import { buildStatementCsv } from '../../src/data/exporter'
import type { Student, Tx } from '../../src/domain/types'

const tx = (o: Partial<Tx> & Pick<Tx, 'id' | 'kind' | 'cents' | 'date'>): Tx => ({
  fundId: 'f1', description: o.id, studentId: null, collectionId: null, source: 'manual', transferId: null, ...o,
})
const students: Student[] = [{ id: 's1', name: 'Anka', archived: false }]
const txs: Tx[] = [
  tx({ id: 'b', kind: 'expense', cents: 3000, date: '2026-10-05' }),
  tx({ id: 'a', kind: 'income', cents: 10000, date: '2026-09-10', studentId: 's1' }),
  tx({ id: 'c', kind: 'income', cents: 500, date: '2026-11-01' }),
  tx({ id: 'x', kind: 'income', cents: 99900, date: '2026-10-01', fundId: 'f2' }),
]

test('running balance is chronological and totals add up', () => {
  const st = buildStatement(txs, students, 'f1', '', '')
  expect(st.rows.map((r) => r.id)).toEqual(['a', 'b', 'c'])
  expect(st.rows.map((r) => r.balance)).toEqual([10000, 7000, 7500])
  expect(st).toMatchObject({ opening: 0, totalIncome: 10500, totalExpense: 3000, closing: 7500 })
  expect(st.rows[0].description).toBe('a (Anka)')
})

test('movements before the start date become the opening balance', () => {
  const st = buildStatement(txs, students, 'f1', '2026-10-01', '2026-10-31')
  expect(st.opening).toBe(10000)
  expect(st.rows.map((r) => r.id)).toEqual(['b'])
  expect(st.closing).toBe(7000)
})

test('empty fund gives an empty statement', () => {
  expect(buildStatement([], students, 'f1', '', '')).toMatchObject({ rows: [], opening: 0, closing: 0 })
})

test('same-day movements keep their original order', () => {
  const st = buildStatement([
    tx({ id: 'p', kind: 'income', cents: 100, date: '2026-10-01' }),
    tx({ id: 'q', kind: 'expense', cents: 50, date: '2026-10-01' }),
  ], [], 'f1', '', '')
  expect(st.rows.map((r) => r.id)).toEqual(['p', 'q'])
})

test('date is shown the Slovak way', () => {
  expect(formatDateSk('2026-12-04')).toBe('4. 12. 2026')
})

test('statement CSV has header, opening row, rows and totals', () => {
  const csv = buildStatementCsv(buildStatement(txs, students, 'f1', '2026-10-01', ''), 'Tr. fond')
  const lines = csv.replace('﻿', '').split('\r\n')
  expect(lines).toContain('Dátum;Popis;Príjem;Výdavok;Zostatok')
  expect(lines).toContain('2026-10-01;Počiatočný stav;;;100,00')
  expect(lines).toContain('2026-10-05;b;;30,00;70,00')
  expect(lines[lines.length - 1]).toBe(';Spolu;5,00;30,00;75,00')
})
