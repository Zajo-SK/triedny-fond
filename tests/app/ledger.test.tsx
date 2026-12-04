import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Ledger } from '../../src/app/Ledger'
import { createMemoryRepo } from '../../src/data/memoryRepo'
import { renderWithRepo } from './helpers'

const D = '2026-12-04'

async function seed() {
  const repo = createMemoryRepo()
  const [tr, te] = await repo.listFunds()
  const a = await repo.addStudent('Anka')
  const c = await repo.createCollection({ name: 'Výlet', centsPerChild: 750, fundId: te.id, studentIds: [a.id] })
  return { repo, tr, te, a, c }
}

test('balance is income minus expenses (200 € - 50 € = 150 €)', async () => {
  const { repo, tr } = await seed()
  await repo.addIncome({ fundId: tr.id, cents: 20000, date: D, description: 'Príspevok', studentId: null })
  await repo.addExpense({ fundId: tr.id, cents: 5000, date: D, description: 'Papier', collectionId: null })
  renderWithRepo(<Ledger />, repo)
  const g = await screen.findByRole('group', { name: 'Zostatok Tr. fond' })
  expect(g).toHaveTextContent(/150,00/)
})

test('filter by collection shows only its movements', async () => {
  const user = userEvent.setup()
  const { repo, tr, te, a, c } = await seed()
  await repo.setPayment(c.id, a.id, true, D)
  await repo.addExpense({ fundId: tr.id, cents: 5000, date: D, description: 'Papier', collectionId: null })
  renderWithRepo(<Ledger />, repo)
  const list = await screen.findByRole('list', { name: 'Pohyby' })
  expect(within(list).getAllByRole('listitem')).toHaveLength(2)
  await user.selectOptions(screen.getByLabelText('Filter zbierka'), c.id)
  expect(within(list).getAllByRole('listitem')).toHaveLength(1)
  expect(te.id).toBeTruthy()
})

test('a transfer is visible in both funds and labelled', async () => {
  const user = userEvent.setup()
  const { repo, tr, te, a, c } = await seed()
  await repo.setPayment(c.id, a.id, true, D)
  await repo.addExpense({ fundId: te.id, cents: 700, date: D, description: 'Vstupné', collectionId: c.id })
  await repo.closeCollection(c.id, { toFundId: tr.id, cents: 50, date: D }, D)
  renderWithRepo(<Ledger />, repo)
  await screen.findByRole('list', { name: 'Pohyby' })
  expect(screen.getByRole('group', { name: 'Zostatok Tr. fond' })).toHaveTextContent(/0,50/)
  expect(screen.getByRole('group', { name: 'Zostatok Terénne dni' })).toHaveTextContent(/0,00/)
  await user.selectOptions(screen.getByLabelText('Filter fond'), tr.id)
  const list = screen.getByRole('list', { name: 'Pohyby' })
  expect(within(list).getAllByRole('listitem')).toHaveLength(1)
  expect(list).toHaveTextContent('Presun zo zbierky Výlet')
})

test('adding a manual income from a student updates the balance', async () => {
  const user = userEvent.setup()
  const { repo, tr, a } = await seed()
  renderWithRepo(<Ledger />, repo)
  await user.type(await screen.findByLabelText('Suma príjmu'), '20')
  await user.selectOptions(screen.getByLabelText('Od koho'), a.id)
  await user.click(screen.getByRole('button', { name: 'Pridať príjem' }))
  await waitFor(() => expect(screen.getByRole('group', { name: 'Zostatok Tr. fond' })).toHaveTextContent(/20,00/))
  const [t] = await repo.listTx()
  expect(t).toMatchObject({ kind: 'income', source: 'manual', studentId: a.id, fundId: tr.id, cents: 2000 })
})

test('invalid income amount is rejected', async () => {
  const user = userEvent.setup()
  const { repo } = await seed()
  renderWithRepo(<Ledger />, repo)
  await user.type(await screen.findByLabelText('Suma príjmu'), '-5')
  await user.click(screen.getByRole('button', { name: 'Pridať príjem' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Zadaj platnú sumu')
  expect(await repo.listTx()).toHaveLength(0)
})
