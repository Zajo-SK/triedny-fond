import { useRef, useState } from 'react'
import { ExpenseSheet } from './ExpenseSheet'

export function ExpenseFab({ onSaved }: { onSaved: () => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState<File[]>([])

  return (
    <>
      <button className="fab" onClick={() => { setPicked([]); setOpen(true); input.current?.click() }}>＋ Výdavok 📷</button>
      <input
        ref={input} className="visually-hidden" type="file" accept="image/*" capture="environment" multiple
        aria-label="Rýchla fotka dokladu"
        onChange={(e) => { setPicked(Array.from(e.target.files ?? [])); e.target.value = '' }}
      />
      {open && <ExpenseSheet initialFiles={picked} onClose={() => setOpen(false)} onSaved={onSaved} />}
    </>
  )
}
