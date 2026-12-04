import { useEffect, useState, type ReactNode } from 'react'
import type { Repo } from '../data/repo'
import { Login } from './Login'
import { RepoProvider } from './RepoContext'
import { Collections } from './Collections'
import { Expenses } from './Expenses'
import { Ledger } from './Ledger'
import { Overview } from './Overview'
import { Settings } from './Settings'
import { Students } from './Students'

export type AuthPort = {
  session(): Promise<boolean>
  signIn(email: string, password: string): Promise<void>
  signOut(): Promise<void>
}

type Tab = 'zbierky' | 'vydavky' | 'fondy' | 'prehlad' | 'ziaci' | 'nastavenia'

const TABS: { id: Tab; label: string }[] = [
  { id: 'zbierky', label: 'Zbierky' },
  { id: 'vydavky', label: 'Výdavky' },
  { id: 'fondy', label: 'Fondy' },
  { id: 'prehlad', label: 'Prehľad' },
  { id: 'ziaci', label: 'Žiaci' },
  { id: 'nastavenia', label: 'Nastavenia' },
]

const SCREENS: Record<Tab, (signOut: () => void) => ReactNode> = {
  zbierky: () => <Collections />,
  vydavky: () => <Expenses />,
  fondy: () => <Ledger />,
  prehlad: () => <Overview />,
  ziaci: () => <Students />,
  nastavenia: (signOut) => <Settings onSignOut={signOut} />,
}

export function App({ repo, auth }: { repo: Repo; auth: AuthPort }) {
  const [signedIn, setSignedIn] = useState<boolean | null>(null)
  const [tab, setTab] = useState<Tab>('zbierky')

  useEffect(() => {
    auth.session().then(setSignedIn)
  }, [auth])

  if (signedIn === null) return <p>Načítavam…</p>
  if (!signedIn) {
    return <Login onSignIn={async (e, p) => { await auth.signIn(e, p); setSignedIn(true) }} />
  }

  const signOut = async () => { await auth.signOut(); setSignedIn(false) }

  return (
    <RepoProvider repo={repo}>
      <main>{SCREENS[tab](signOut)}</main>
      <nav>
        {TABS.map((t) => (
          <button key={t.id} aria-current={tab === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>
    </RepoProvider>
  )
}
