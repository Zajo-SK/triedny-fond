import type { SupabaseClient } from '@supabase/supabase-js'
import type { Collection, Student, Tx } from '../domain/types'
import type { Receipt, Repo } from './repo'

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>

const ok = (r: { data: any; error: { message: string } | null }): any => {
  if (r.error) throw new Error(r.error.message)
  return r.data
}

const toTx = (r: Row): Tx => ({
  id: r.id, fundId: r.fund_id, kind: r.kind, cents: r.cents, date: r.date, description: r.description,
  studentId: r.student_id, collectionId: r.collection_id, source: r.source, transferId: r.transfer_id,
})
const toStudent = (r: Row): Student => ({ id: r.id, name: r.name, archived: r.archived })
const toCollection = (r: Row): Collection => ({
  id: r.id, name: r.name, centsPerChild: r.cents_per_child, fundId: r.fund_id, closedAt: r.closed_at, createdAt: r.created_at ?? new Date().toISOString(),
  studentIds: (r.collection_students ?? []).map((x: Row) => x.student_id),
})

export function createSupabaseRepo(db: SupabaseClient): Repo {
  const BUCKET = 'receipts'

  return {
    async listFunds() {
      return ok(await db.from('funds').select('id, name').order('sort'))
    },

    async listStudents() {
      return ok(await db.from('students').select('*').order('name')).map((r: Row) => toStudent(r))
    },
    async addStudent(name) {
      return toStudent(ok(await db.from('students').insert({ name }).select().single()))
    },
    async renameStudent(id, name) { ok(await db.from('students').update({ name }).eq('id', id)) },
    async setStudentArchived(id, archived) { ok(await db.from('students').update({ archived }).eq('id', id)) },

    async listCollections() {
      return ok(await db.from('collections').select('*, collection_students(student_id)').order('name')).map((r: Row) => toCollection(r))
    },
    async createCollection(i) {
      const row = ok(await db.from('collections')
        .insert({ name: i.name, cents_per_child: i.centsPerChild, fund_id: i.fundId }).select().single())
      const links = await db.from('collection_students')
        .insert(i.studentIds.map((student_id) => ({ collection_id: row.id, student_id })))
      if (links.error) {
        await db.from('collections').delete().eq('id', row.id)
        throw new Error(links.error.message)
      }
      return toCollection({ ...row, collection_students: i.studentIds.map((student_id) => ({ student_id })) })
    },

    async updateCollection(id, patch) {
      if (!patch.name.trim() || !Number.isInteger(patch.centsPerChild) || patch.centsPerChild <= 0 || patch.studentIds.length === 0) {
        throw new Error('invalid')
      }
      const c = toCollection(ok(await db.from('collections').select('*, collection_students(student_id)').eq('id', id).single()))
      if (c.closedAt) throw new Error('collection-closed')
      const paid: Row[] = ok(await db.from('transactions').select('id, student_id').eq('collection_id', id).eq('source', 'payment')) ?? []
      if (paid.length && (patch.centsPerChild !== c.centsPerChild || patch.fundId !== c.fundId)) throw new Error('has-payments')
      if (paid.some((t) => t.student_id && !patch.studentIds.includes(t.student_id))) throw new Error('student-paid')
      ok(await db.from('collections').update({ name: patch.name.trim(), cents_per_child: patch.centsPerChild, fund_id: patch.fundId }).eq('id', id))
      const added = patch.studentIds.filter((s) => !c.studentIds.includes(s))
      const removed = c.studentIds.filter((s) => !patch.studentIds.includes(s))
      if (added.length) ok(await db.from('collection_students').insert(added.map((student_id) => ({ collection_id: id, student_id }))))
      if (removed.length) ok(await db.from('collection_students').delete().eq('collection_id', id).in('student_id', removed))
      return { ...c, name: patch.name.trim(), centsPerChild: patch.centsPerChild, fundId: patch.fundId, studentIds: [...patch.studentIds] }
    },
    async deleteCollection(id) {
      const used: Row[] = ok(await db.from('transactions').select('id').eq('collection_id', id).limit(1)) ?? []
      if (used.length) throw new Error('has-transactions')
      ok(await db.from('collections').delete().eq('id', id))
    },

    async listTx() {
      return ok(await db.from('transactions').select('*').order('date').order('created_at')).map((r: Row) => toTx(r))
    },
    async setPayment(collectionId, studentId, paid, date) {
      const c = ok(await db.from('collections').select('*, collection_students(student_id)').eq('id', collectionId).single())
      if (c.closed_at) throw new Error('collection-closed')
      if (!toCollection(c).studentIds.includes(studentId)) throw new Error('not-participant')
      if (paid) {
        // Plain insert: the unique index is partial (where source = 'payment'), so ON CONFLICT cannot target it.
        // A duplicate (double click) is reported as 23505 and simply ignored.
        const ins = await db.from('transactions').insert({
          fund_id: c.fund_id, kind: 'income', cents: c.cents_per_child, date, description: c.name,
          student_id: studentId, collection_id: collectionId, source: 'payment',
        })
        if (ins.error && ins.error.code !== '23505') throw new Error(ins.error.message)
      } else {
        ok(await db.from('transactions').delete()
          .eq('collection_id', collectionId).eq('student_id', studentId).eq('source', 'payment'))
      }
    },

    async addExpense(i) {
      return toTx(ok(await db.from('transactions').insert({
        fund_id: i.fundId, kind: 'expense', cents: i.cents, date: i.date, description: i.description,
        collection_id: i.collectionId, source: 'manual',
      }).select().single()))
    },
    async updateExpense(id, patch) {
      const row: Row = {}
      if (patch.cents !== undefined) row.cents = patch.cents
      if (patch.date !== undefined) row.date = patch.date
      if (patch.description !== undefined) row.description = patch.description
      if (patch.fundId !== undefined) row.fund_id = patch.fundId
      if (patch.collectionId !== undefined) row.collection_id = patch.collectionId
      ok(await db.from('transactions').update(row).eq('id', id).eq('source', 'manual').eq('kind', 'expense'))
    },
    async deleteExpense(id) {
      const t = ok(await db.from('transactions').select('id, source, kind').eq('id', id).maybeSingle())
      if (!t || t.source !== 'manual' || t.kind !== 'expense') throw new Error('not-deletable')
      const rs = ok(await db.from('receipts').select('storage_path').eq('transaction_id', id))
      if (rs.length) await db.storage.from(BUCKET).remove(rs.map((r: Row) => r.storage_path))
      ok(await db.from('transactions').delete().eq('id', id))
    },
    async addIncome(i) {
      return toTx(ok(await db.from('transactions').insert({
        fund_id: i.fundId, kind: 'income', cents: i.cents, date: i.date, description: i.description,
        student_id: i.studentId, source: 'manual',
      }).select().single()))
    },
    async updateIncome(id, patch) {
      const rows = ok(await db.from('transactions').update({
        fund_id: patch.fundId, cents: patch.cents, date: patch.date,
        description: patch.description, student_id: patch.studentId,
      }).eq('id', id).eq('source', 'manual').eq('kind', 'income').select('id'))
      if (!rows.length) throw new Error('not-editable')
    },
    async deleteIncome(id) {
      const rows = ok(await db.from('transactions').delete()
        .eq('id', id).eq('source', 'manual').eq('kind', 'income').select('id'))
      if (!rows.length) throw new Error('not-deletable')
    },

    async closeCollection(collectionId, transfer, date) {
      ok(await db.rpc('close_collection', {
        p_collection: collectionId,
        p_to_fund: transfer?.toFundId ?? null,
        p_cents: transfer?.cents ?? null,
        p_date: transfer ? transfer.date : date,
      }))
    },

    async addReceipt(txId, file) {
      const path = `${txId}/${crypto.randomUUID()}.jpg`
      const up = await db.storage.from(BUCKET).upload(path, file, { contentType: 'image/jpeg' })
      if (up.error) throw new Error(up.error.message)
      const ins = await db.from('receipts').insert({ transaction_id: txId, storage_path: path })
      if (ins.error) {
        await db.storage.from(BUCKET).remove([path])
        throw new Error(ins.error.message)
      }
    },
    async listReceipts(txId): Promise<Receipt[]> {
      const rs = ok(await db.from('receipts').select('id, storage_path').eq('transaction_id', txId))
      const out: Receipt[] = []
      for (const r of rs as Row[]) {
        const s = await db.storage.from(BUCKET).createSignedUrl(r.storage_path, 3600)
        if (s.data) out.push({ id: r.id, url: s.data.signedUrl })
      }
      return out
    },
    async deleteReceipt(id) {
      const r = ok(await db.from('receipts').select('storage_path').eq('id', id).maybeSingle())
      if (r) await db.storage.from(BUCKET).remove([r.storage_path])
      ok(await db.from('receipts').delete().eq('id', id))
    },
  }
}
