import { useState } from 'react'
import { Settings } from './Settings'
import { Students } from './Students'

export function More({ onSignOut }: { onSignOut: () => void }) {
  const [page, setPage] = useState<'menu' | 'ziaci' | 'nastavenia'>('menu')
  if (page === 'ziaci') return <><button className="ghost" onClick={() => setPage('menu')}>← Späť</button><Students /></>
  if (page === 'nastavenia') return <><button className="ghost" onClick={() => setPage('menu')}>← Späť</button><Settings onSignOut={onSignOut} /></>
  return (
    <section aria-label="Viac">
      <h1>Viac</h1>
      <ul>
        <li><button onClick={() => setPage('ziaci')}>Žiaci</button></li>
        <li><button onClick={() => setPage('nastavenia')}>Nastavenia</button></li>
      </ul>
    </section>
  )
}
