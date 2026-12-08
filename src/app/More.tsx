import { useState } from 'react'
import { Settings } from './Settings'
import { Statement } from './Statement'
import { Students } from './Students'

export function More({ onSignOut }: { onSignOut: () => void }) {
  const [page, setPage] = useState<'menu' | 'ziaci' | 'vypis' | 'nastavenia'>('menu')
  if (page === 'ziaci') return <><button className="ghost" onClick={() => setPage('menu')}>← Späť</button><Students /></>
  if (page === 'vypis') return <><button className="ghost no-print" onClick={() => setPage('menu')}>← Späť</button><Statement /></>
  if (page === 'nastavenia') return <><button className="ghost" onClick={() => setPage('menu')}>← Späť</button><Settings onSignOut={onSignOut} /></>
  return (
    <section aria-label="Viac">
      <h1>Viac</h1>
      <ul>
        <li><button className="menu-btn" onClick={() => setPage('ziaci')}><span aria-hidden>👧</span> Žiaci</button></li>
        <li><button className="menu-btn" onClick={() => setPage('vypis')}><span aria-hidden>🖨️</span> Výpis na tlač</button></li>
        <li><button className="menu-btn" onClick={() => setPage('nastavenia')}><span aria-hidden>⚙️</span> Nastavenia</button></li>
      </ul>
    </section>
  )
}
