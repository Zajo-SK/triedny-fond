import { collectionSummary } from '../domain/ledger'
import type { Collection, Student, Tx } from '../domain/types'
import type { CloseTransfer, Receipt, Repo } from './repo'

const uid = () => crypto.randomUUID()

export function createMemoryRepo(): Repo {
  const funds = [
    { id: 'fund-tr', name: 'Tr. fond' },
    { id: 'fund-te', name: 'Terénne dni' },
  ]
  let students: Student[] = []
  let collections: Collection[] = []
  let txs: Tx[] = []
  let receipts: { id: string; txId: string; blob: Blob }[] = []

  const getCollection = (id: string) => {
    const c = collections.find((x) => x.id === id)
    if (!c) throw new Error('not-found')
    return c
  }

  return {
    async listFunds() { return funds.map((f) => ({ ...f })) },

    async listStudents() { return students.map((s) => ({ ...s })) },
    async addStudent(name) {
      const s: Student = { id: uid(), name, archived: false }
      students.push(s)
      return { ...s }
    },
    async renameStudent(id, name) { students = students.map((s) => (s.id === id ? { ...s, name } : s)) },
    async setStudentArchived(id, archived) { students = students.map((s) => (s.id === id ? { ...s, archived } : s)) },

    async listCollections() { return collections.map((c) => ({ ...c, studentIds: [...c.studentIds] })) },
    async createCollection(i) {
      const c: Collection = { id: uid(), closedAt: null, createdAt: new Date().toISOString(), ...i, studentIds: [...i.studentIds] }
      collections.push(c)
      return { ...c }
    },

    async updateCollection(id, patch) {
      const c = getCollection(id)
      if (c.closedAt) throw new Error('collection-closed')
      if (!patch.name.trim() || !Number.isInteger(patch.centsPerChild) || patch.centsPerChild <= 0 || patch.studentIds.length === 0) {
        throw new Error('invalid')
      }
      const paid = txs.filter((t) => t.collectionId === id && t.source === 'payment')
      if (paid.length && (patch.centsPerChild !== c.centsPerChild || patch.fundId !== c.fundId)) throw new Error('has-payments')
      if (paid.some((t) => t.studentId && !patch.studentIds.includes(t.studentId))) throw new Error('student-paid')
      const next: Collection = { ...c, name: patch.name.trim(), centsPerChild: patch.centsPerChild, fundId: patch.fundId, studentIds: [...patch.studentIds] }
      collections = collections.map((x) => (x.id === id ? next : x))
      return { ...next, studentIds: [...next.studentIds] }
    },
    async deleteCollection(id) {
      getCollection(id)
      if (txs.some((t) => t.collectionId === id)) throw new Error('has-transactions')
      collections = collections.filter((x) => x.id !== id)
    },

    async listTx() { return txs.map((t) => ({ ...t })) },
    async setPayment(collectionId, studentId, paid, date) {
      const c = getCollection(collectionId)
      if (c.closedAt) throw new Error('collection-closed')
      if (!c.studentIds.includes(studentId)) throw new Error('not-participant')
      const existing = txs.find((t) => t.collectionId === collectionId && t.studentId === studentId && t.source === 'payment')
      if (paid && !existing) {
        txs.push({
          id: uid(), fundId: c.fundId, kind: 'income', cents: c.centsPerChild, date,
          description: c.name, studentId, collectionId, source: 'payment', transferId: null,
        })
      } else if (!paid && existing) {
        txs = txs.filter((t) => t.id !== existing.id)
      }
    },

    async addExpense(i) {
      const t: Tx = { id: uid(), kind: 'expense', studentId: null, source: 'manual', transferId: null, ...i }
      txs.push(t)
      return { ...t }
    },
    async updateExpense(id, patch) { txs = txs.map((t) => (t.id === id ? { ...t, ...patch } : t)) },
    async deleteExpense(id) {
      const t = txs.find((x) => x.id === id)
      if (!t || t.source !== 'manual' || t.kind !== 'expense') throw new Error('not-deletable')
      txs = txs.filter((x) => x.id !== id)
      receipts = receipts.filter((r) => r.txId !== id)
    },
    async addIncome(i) {
      const t: Tx = { id: uid(), kind: 'income', collectionId: null, source: 'manual', transferId: null, ...i }
      txs.push(t)
      return { ...t }
    },
    async updateIncome(id, patch) {
      const t = txs.find((x) => x.id === id)
      if (!t || t.source !== 'manual' || t.kind !== 'income') throw new Error('not-editable')
      txs = txs.map((x) => (x.id === id ? { ...x, ...patch } : x))
    },
    async deleteIncome(id) {
      const t = txs.find((x) => x.id === id)
      if (!t || t.source !== 'manual' || t.kind !== 'income') throw new Error('not-deletable')
      txs = txs.filter((x) => x.id !== id)
    },

    async closeCollection(collectionId, transfer: CloseTransfer | null, date) {
      const c = getCollection(collectionId)
      if (c.closedAt) throw new Error('already-closed')
      if (transfer) {
        if (transfer.toFundId === c.fundId) throw new Error('same-fund')
        const { surplus } = collectionSummary(c, txs)
        if (!Number.isInteger(transfer.cents) || transfer.cents <= 0 || transfer.cents > surplus) {
          throw new Error('invalid-amount')
        }
        const transferId = uid()
        const base = { studentId: null, collectionId, source: 'transfer' as const, transferId, date: transfer.date }
        txs.push(
          { id: uid(), fundId: c.fundId, kind: 'expense', cents: transfer.cents, description: `Presun zo zbierky ${c.name}`, ...base },
          { id: uid(), fundId: transfer.toFundId, kind: 'income', cents: transfer.cents, description: `Presun zo zbierky ${c.name}`, ...base },
        )
      }
      collections = collections.map((x) => (x.id === collectionId ? { ...x, closedAt: date } : x))
    },

    async addReceipt(txId, file) { receipts.push({ id: uid(), txId, blob: file }) },
    async listReceipts(txId): Promise<Receipt[]> {
      return receipts.filter((r) => r.txId === txId).map((r) => ({ id: r.id, url: `memory://${r.id}` }))
    },
    async deleteReceipt(id) { receipts = receipts.filter((r) => r.id !== id) },
  }
}
