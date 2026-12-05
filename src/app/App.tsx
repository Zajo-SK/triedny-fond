import { useEffect, useState } from 'react'
import type { Repo } from '../data/repo'
import { Collections } from './Collections'
import { Home } from './Home'
import { Ledger } from './Ledger'
import { Login } from './Login'
import { More } from './More'
import { RepoProvider } from './RepoContext'
import { Sheet } from './ui/Sheet'

export type AuthPort = {
  session(): Promise<boolean>
  signIn(email: string, password: string): Promise<void>
  signOut(): Promise<void>
}

type Tab = 'domov' | 'zbierky' | 'peniaze' | 'viac'

const TABS: { id: Tab; label: string }[] = [
  { id: 'domov', label: 'Domov' },
  { id: 'zbierky', label: 'Zbierky' },
  { id: 'peniaze', label: 'Peniaze' },
  { id: 'viac', label: 'Viac' },
]

export function App({ repo, auth }: { repo: Repo; auth: AuthPort }) {
  const [signedIn, setSignedIn] = useState<boolean | null>(null)
  const [tab, setTab] = useState<Tab>('domov')
  const [version, setVersion] = useState(0)
  const [openCollectionId, setOpenCollectionId] = useState<string | null>(null)
  const [addingExpense, setAddingExpense] = useState(false)

  useEffect(() => {
    auth.session().then(setSignedIn)
  }, [auth])

  if (signedIn === null) return <p>Načítavam…</p>
  if (!signedIn) {
    return <Login onSignIn={async (e, p) => { await auth.signIn(e, p); setSignedIn(true) }} />
  }

  const signOut = async () => { await auth.signOut(); setSignedIn(false) }
  const go = (t: Tab) => { setOpenCollectionId(null); setTab(t) }

  return (
    <RepoProvider repo={repo}>
      <main key={`${tab}-${version}-${openCollectionId}`}>
        {tab === 'domov' && <Home onOpenCollection={(id) => { setOpenCollectionId(id); setTab('zbierky') }} />}
        {tab === 'zbierky' && <Collections initialOpenId={openCollectionId} />}
        {tab === 'peniaze' && <Ledger />}
        {tab === 'viac' && <More onSignOut={signOut} />}
      </main>
      {tab !== 'viac' && <button className="fab" onClick={() => setAddingExpense(true)}>＋ Výdavok 📷</button>}
      {addingExpense && (
        <Sheet title="Nový výdavok" onClose={() => { setAddingExpense(false); setVersion((v) => v + 1) }}>
          <p className="muted">Formulár sa doplní v ďalšom kroku.</p>
        </Sheet>
      )}
      <nav>
        {TABS.map((t) => (
          <button key={t.id} aria-current={tab === t.id ? 'page' : undefined} onClick={() => go(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>
    </RepoProvider>
  )
}
