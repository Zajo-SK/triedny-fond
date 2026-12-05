import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabaseRepo } from '../../src/data/supabaseRepo'

/** Minimal chainable stub of the supabase-js query builder. Results are keyed by `${table}.${firstOp}`. */
function stub(results: Record<string, { data?: unknown; error?: { code?: string; message: string } | null }>) {
  const calls: string[] = []
  const from = (table: string) => {
    let first = ''
    const q: Record<string, unknown> = {}
    for (const op of ['select', 'insert', 'upsert', 'delete', 'update', 'eq', 'single', 'maybeSingle', 'order', 'in', 'limit']) {
      q[op] = () => {
        if (!first) first = op
        calls.push(`${table}.${op}`)
        return q
      }
    }
    q.then = (res: (v: unknown) => unknown) => res({ data: null, error: null, ...results[`${table}.${first}`] })
    return q
  }
  return { db: { from } as unknown as SupabaseClient, calls }
}

const collection = {
  id: 'c1', name: 'Výlet', cents_per_child: 750, fund_id: 'f1', closed_at: null,
  collection_students: [{ student_id: 's1' }],
}

test('setPayment(true) uses a plain insert (no upsert: the unique index is partial) and ignores duplicates', async () => {
  const { db, calls } = stub({
    'collections.select': { data: collection },
    'transactions.insert': { error: { code: '23505', message: 'duplicate key' } },
    'transactions.upsert': { error: { code: '42P10', message: 'no unique constraint matching ON CONFLICT' } },
  })
  await expect(createSupabaseRepo(db).setPayment('c1', 's1', true, '2026-12-04')).resolves.toBeUndefined()
  expect(calls).not.toContain('transactions.upsert')
})

test('setPayment(true) still surfaces other insert errors', async () => {
  const { db } = stub({
    'collections.select': { data: collection },
    'transactions.insert': { error: { code: 'P0001', message: 'collection-closed' } },
  })
  await expect(createSupabaseRepo(db).setPayment('c1', 's1', true, '2026-12-04')).rejects.toThrow('collection-closed')
})

test('updateCollection rejects a price change after a payment without writing (has-payments)', async () => {
  const { db, calls } = stub({
    'collections.select': { data: collection },
    'transactions.select': { data: [{ id: 't1', student_id: 's1' }] },
  })
  await expect(createSupabaseRepo(db).updateCollection('c1', {
    name: 'Výlet', centsPerChild: 800, fundId: 'f1', studentIds: ['s1'],
  })).rejects.toThrow('has-payments')
  expect(calls).not.toContain('collections.update')
  expect(calls).not.toContain('collection_students.insert')
})

test('deleteCollection rejects when any transaction exists without deleting (has-transactions)', async () => {
  const { db, calls } = stub({
    'transactions.select': { data: [{ id: 't1' }] },
  })
  await expect(createSupabaseRepo(db).deleteCollection('c1')).rejects.toThrow('has-transactions')
  expect(calls).not.toContain('collections.delete')
})
