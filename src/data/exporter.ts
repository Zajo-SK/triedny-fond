import { centsToInput } from '../domain/money'
import type { Fund, Student, Tx } from '../domain/types'
import type { Repo } from './repo'

const SOURCE = { payment: 'zbierka', manual: 'ručne', transfer: 'presun' } as const

function field(v: string): string {
  return /[;"\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
}
function row(cells: string[]): string { return cells.map(field).join(';') }

export function buildCsv(txs: Tx[], students: Student[], funds: Fund[]): string {
  const lines = [row(['Dátum', 'Fond', 'Druh', 'Suma', 'Od koho', 'Popis', 'Zdroj'])]
  for (const t of [...txs].sort((a, b) => a.date.localeCompare(b.date))) {
    lines.push(row([
      t.date,
      funds.find((f) => f.id === t.fundId)?.name ?? '',
      t.kind === 'income' ? 'príjem' : 'výdavok',
      centsToInput(t.cents),
      students.find((s) => s.id === t.studentId)?.name ?? '',
      t.description,
      SOURCE[t.source],
    ]))
  }
  return '﻿' + lines.join('\r\n')
}

export type FetchBytes = (url: string) => Promise<Uint8Array>
export const defaultFetchBytes: FetchBytes = async (url) => new Uint8Array(await (await fetch(url)).arrayBuffer())

export async function buildExportZip(repo: Repo, fetchBytes: FetchBytes = defaultFetchBytes): Promise<Uint8Array> {
  const [funds, students, txs] = await Promise.all([repo.listFunds(), repo.listStudents(), repo.listTx()])
  const { default: JSZip } = await import('jszip')
  const zip = new JSZip()
  zip.file('pohyby.csv', buildCsv(txs, students, funds))
  zip.file('ziaci.csv', '﻿' + [row(['Meno', 'Archivovaný']), ...students.map((s) => row([s.name, s.archived ? 'áno' : 'nie']))].join('\r\n'))
  for (const t of txs.filter((x) => x.kind === 'expense' && x.source === 'manual')) {
    const receipts = await repo.listReceipts(t.id)
    let n = 1
    for (const r of receipts) {
      zip.file(`doklady/${t.date}_${t.id.slice(0, 8)}_${n++}.jpg`, await fetchBytes(r.url))
    }
  }
  return zip.generateAsync({ type: 'uint8array' })
}
