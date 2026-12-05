import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Money } from '../../src/app/Money'
import { createMemoryRepo } from '../../src/data/memoryRepo'
import { renderWithRepo } from './helpers'

const D = '2026-12-04'

test('shows Pohyby by default and switches to Na dieťa', async () => {
  const user = userEvent.setup()
  const repo = createMemoryRepo()
  renderWithRepo(<Money />, repo)
  expect(await screen.findByRole('list', { name: 'Pohyby' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Pohyby' })).toHaveAttribute('aria-pressed', 'true')
  await user.click(screen.getByRole('button', { name: 'Na dieťa' }))
  expect(await screen.findByRole('group', { name: 'Fond Tr. fond' })).toBeInTheDocument()
  expect(screen.queryByRole('list', { name: 'Pohyby' })).not.toBeInTheDocument()
})

test('＋ Príjem opens a dialog and saving closes it and shows the balance', async () => {
  const user = userEvent.setup()
  const repo = createMemoryRepo()
  renderWithRepo(<Money />, repo)
  await user.click(await screen.findByRole('button', { name: '＋ Príjem' }))
  expect(screen.getByRole('dialog', { name: 'Nový príjem' })).toBeInTheDocument()
  await user.type(screen.getByLabelText('Suma príjmu'), '20')
  await user.click(screen.getByRole('button', { name: 'Pridať príjem' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  await waitFor(() => expect(screen.getByRole('group', { name: 'Zostatok Tr. fond' })).toHaveTextContent(/20,00/))
})

test('tapping a manual expense opens it for editing; payments and transfers are not editable', async () => {
  const user = userEvent.setup()
  const repo = createMemoryRepo()
  const [tr, te] = await repo.listFunds()
  const a = await repo.addStudent('Anka')
  const c = await repo.createCollection({ name: 'Výlet', centsPerChild: 750, fundId: te.id, studentIds: [a.id] })
  await repo.setPayment(c.id, a.id, true, D)
  await repo.addExpense({ fundId: tr.id, cents: 1000, date: D, description: 'Papier', collectionId: null })
  renderWithRepo(<Money />, repo)
  expect(await screen.findByText(/Papier/)).toBeInTheDocument()
  expect(screen.getAllByRole('button', { name: /Papier|Výlet/ })).toHaveLength(1)
  await user.click(screen.getByRole('button', { name: /Papier/ }))
  const dlg = await screen.findByRole('dialog', { name: 'Upraviť výdavok' })
  expect(dlg).toBeInTheDocument()
  expect(await screen.findByLabelText('Popis')).toHaveValue('Papier')
})

test('an expense with a receipt shows a paperclip', async () => {
  const repo = createMemoryRepo()
  const [tr] = await repo.listFunds()
  const t = await repo.addExpense({ fundId: tr.id, cents: 1000, date: D, description: 'Papier', collectionId: null })
  await repo.addReceipt(t.id, new Blob(['x']))
  renderWithRepo(<Money />, repo)
  expect(await screen.findByLabelText('Má doklad')).toBeInTheDocument()
})
