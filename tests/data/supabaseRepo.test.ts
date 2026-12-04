import { createClient } from '@supabase/supabase-js'
import { createSupabaseRepo } from '../../src/data/supabaseRepo'
import { runRepoContract } from './contract'

// DANGER: this wipes students/collections/transactions/receipts. Only run against a fresh/test project.
const env = process.env
const enabled = !!(env.SUPABASE_TEST_URL && env.SUPABASE_TEST_KEY && env.SUPABASE_TEST_EMAIL
  && env.SUPABASE_TEST_PASSWORD && env.SUPABASE_TEST_WIPE_OK === 'yes')

if (enabled) {
  runRepoContract('supabase', async () => {
    const client = createClient(env.SUPABASE_TEST_URL!, env.SUPABASE_TEST_KEY!)
    const { error } = await client.auth.signInWithPassword({
      email: env.SUPABASE_TEST_EMAIL!, password: env.SUPABASE_TEST_PASSWORD!,
    })
    if (error) throw error
    for (const t of ['receipts', 'transactions', 'collection_students', 'collections', 'students']) {
      const { error: e } = await client.from(t).delete().not('id', 'is', null)
      if (e && t !== 'collection_students') throw e
    }
    return createSupabaseRepo(client)
  })
} else {
  test.skip('supabase contract skipped (set SUPABASE_TEST_* and SUPABASE_TEST_WIPE_OK=yes)', () => {})
}
