import JSZip from 'jszip'
import { buildCsv, buildExportZip } from '../../src/data/exporter'
import { createMemoryRepo } from '../../src/data/memoryRepo'

const funds = [{ id: 'f1', name: 'Tr. fond' }]
const students = [{ id: 's1', name: 'Anka', archived: false }]
const tx = (p = {}) => ({
  id: 't1', fundId: 'f1', kind: 'income' as const, cents: 750, date: '2026-12-04', description: 'Príspevok',
  studentId: 's1', collectionId: null, source: 'manual' as const, transferId: null, ...p,
})

test('buildCsv has a BOM, a header and a formatted row', () => {
  const csv = buildCsv([tx()], students, funds)
  expect(csv.startsWith('﻿')).toBe(true)
  const lines = csv.slice(1).split('\r\n')
  expect(lines[0]).toBe('Dátum;Fond;Druh;Suma;Od koho;Popis;Zdroj')
  expect(lines[1]).toBe('2026-12-04;Tr. fond;príjem;7,50;Anka;Príspevok;ručne')
})

test('buildCsv quotes fields with semicolons, quotes and newlines', () => {
  const csv = buildCsv([tx({ description: 'a;b "c"\nd', kind: 'expense' })], students, funds)
  expect(csv).toContain('"a;b ""c""\nd"')
  expect(csv).toContain(';výdavok;')
})

test('buildExportZip contains csv files and the receipt images', async () => {
  const repo = createMemoryRepo()
  const [tr] = await repo.listFunds()
  await repo.addStudent('Anka')
  const e = await repo.addExpense({ fundId: tr.id, cents: 500, date: '2026-12-04', description: 'Lístky', collectionId: null })
  await repo.addReceipt(e.id, new Blob(['x']))
  const bytes = await buildExportZip(repo, async () => new Uint8Array([1, 2, 3]))
  const zip = await new JSZip().loadAsync(bytes)
  const names = Object.keys(zip.files)
  expect(names).toContain('pohyby.csv')
  expect(names).toContain('ziaci.csv')
  expect(names.some((n) => n.startsWith('doklady/') && n.endsWith('.jpg'))).toBe(true)
  expect(await zip.file('pohyby.csv')!.async('string')).toContain('Lístky')
})
