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
  await user.click(await screen.findByRole('button', { name: '＋ Príjem' }))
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
  await user.click(await screen.findByRole('button', { name: '＋ Príjem' }))
  await user.type(await screen.findByLabelText('Suma príjmu'), '-5')
  await user.click(screen.getByRole('button', { name: 'Pridať príjem' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Zadaj platnú sumu')
  expect(await repo.listTx()).toHaveLength(0)
})

test('income: empty date is rejected and a double click adds only one income', async () => {
  const user = userEvent.setup()
  const mem = createMemoryRepo()
  const repo = { ...mem, addIncome: async (i: Parameters<typeof mem.addIncome>[0]) => { await new Promise((r) => setTimeout(r, 30)); return mem.addIncome(i) } }
  renderWithRepo(<Ledger />, repo)
  await user.click(await screen.findByRole('button', { name: '＋ Príjem' }))
  await user.type(await screen.findByLabelText('Suma príjmu'), '20')
  await user.clear(screen.getByLabelText('Dátum príjmu'))
  await user.click(screen.getByRole('button', { name: 'Pridať príjem' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Zadaj dátum')
  expect(await mem.listTx()).toHaveLength(0)
  await user.type(screen.getByLabelText('Dátum príjmu'), '2026-12-04')
  await user.dblClick(screen.getByRole('button', { name: 'Pridať príjem' }))
  await new Promise((r) => setTimeout(r, 100))
  expect(await mem.listTx()).toHaveLength(1)
})

test('tapping a manual income edits it and the balance follows', async () => {
  const user = userEvent.setup()
  const { repo, tr } = await seed()
  await repo.addIncome({ fundId: tr.id, cents: 20000, date: D, description: 'Príspevok', studentId: null })
  renderWithRepo(<Ledger />, repo)
  await user.click(await screen.findByRole('button', { name: /Príspevok/ }))
  const amount = await screen.findByLabelText('Suma príjmu')
  expect(amount).toHaveValue('200,00')
  await user.clear(amount)
  await user.type(amount, '150')
  await user.click(screen.getByRole('button', { name: 'Uložiť príjem' }))
  await waitFor(() => expect(screen.getByRole('group', { name: 'Zostatok Tr. fond' })).toHaveTextContent(/150,00/))
  const txs = await repo.listTx()
  expect(txs).toHaveLength(1)
  expect(txs[0]).toMatchObject({ kind: 'income', cents: 15000 })
})

test('a manual income is deleted only after confirmation', async () => {
  const user = userEvent.setup()
  const { repo, tr } = await seed()
  await repo.addIncome({ fundId: tr.id, cents: 20000, date: D, description: 'Príspevok', studentId: null })
  renderWithRepo(<Ledger />, repo)
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  await user.click(await screen.findByRole('button', { name: /Príspevok/ }))
  await user.click(await screen.findByRole('button', { name: 'Zmazať príjem' }))
  expect(await repo.listTx()).toHaveLength(1)
  confirm.mockReturnValue(true)
  await user.click(screen.getByRole('button', { name: 'Zmazať príjem' }))
  await waitFor(async () => expect(await repo.listTx()).toHaveLength(0))
  confirm.mockRestore()
})

test('payments are not editable as income', async () => {
  const { repo, a, c } = await seed()
  await repo.setPayment(c.id, a.id, true, D)
  renderWithRepo(<Ledger />, repo)
  const list = await screen.findByRole('list', { name: 'Pohyby' })
  expect(within(list).queryByRole('button')).toBeNull()
  const [t] = await repo.listTx()
  await expect(repo.updateIncome(t.id, { fundId: t.fundId, cents: 1, date: D, description: 'x', studentId: null })).rejects.toThrow('not-editable')
  await expect(repo.deleteIncome(t.id)).rejects.toThrow('not-deletable')
})
