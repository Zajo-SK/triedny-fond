import { useState } from 'react'
import { Ledger } from './Ledger'
import { Overview } from './Overview'

export function Money() {
  const [view, setView] = useState<'pohyby' | 'dieta'>('pohyby')
  return (
    <section aria-label="Peniaze">
      <h1>Peniaze</h1>
      <div className="segmented">
        <button aria-pressed={view === 'pohyby'} onClick={() => setView('pohyby')}>Pohyby</button>
        <button aria-pressed={view === 'dieta'} onClick={() => setView('dieta')}>Na dieťa</button>
      </div>
      {view === 'pohyby' ? <Ledger /> : <Overview />}
    </section>
  )
}
