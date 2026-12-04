import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App, type AuthPort } from './app/App'
import { createSupabase } from './data/supabaseClient'
import { createSupabaseRepo } from './data/supabaseRepo'
import './index.css'

const db = createSupabase()
const auth: AuthPort = {
  session: async () => !!(await db.auth.getSession()).data.session,
  signIn: async (email, password) => {
    const { error } = await db.auth.signInWithPassword({ email, password })
    if (error) throw error
  },
  signOut: async () => { await db.auth.signOut() },
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App repo={createSupabaseRepo(db)} auth={auth} />
  </StrictMode>,
)
