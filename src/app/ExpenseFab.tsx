import { useState } from 'react'
import { ExpenseSheet } from './ExpenseSheet'

/** Opens the expense form only; the photo is optional and added from inside the form. */
export function ExpenseFab({ onSaved }: { onSaved: () => void }) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button className="fab" onClick={() => setOpen(true)}>＋ Výdavok</button>
      {open && <ExpenseSheet onClose={() => setOpen(false)} onSaved={onSaved} />}
    </>
  )
}
