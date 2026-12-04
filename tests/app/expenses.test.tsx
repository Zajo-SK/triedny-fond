import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Expenses } from '../../src/app/Expenses'
import { createMemoryRepo } from '../../src/data/memoryRepo'
import type { Repo } from '../../src/data/repo'
import { renderWithRepo } from './helpers'

vi.mock('../../src/data/image', () => ({ resizeImage: async (f: Blob) => f, fitSize: () => ({ w: 1, h: 1 }) }))

const photo = () => new File(['x'], 'doklad.jpg', { type: 'image/jpeg' })

async function fill(user: ReturnType<typeof userEvent.setup>, amount = '12,40', withPhoto = true) {
  await user.type(await screen.findByLabelText('Suma'), amount)
  await user.type(screen.getByLabelText('Popis'), 'Lístky')
  if (withPhoto) await user.upload(screen.getByLabelText('Fotka dokladu'), photo())
  await user.click(screen.getByRole('button', { name: 'Uložiť výdavok' }))
}

afterEach(() => vi.restoreAllMocks())

test('saves an expense with a receipt photo and lists it', async () => {
  const user = userEvent.setup()
  const { repo } = renderWithRepo(<Expenses />)
  await fill(user)
  expect(await screen.findByText(/Lístky/)).toBeInTheDocument()
  const [t] = await repo.listTx()
  expect(t).toMatchObject({ kind: 'expense', cents: 1240, source: 'manual' })
  expect(await repo.listReceipts(t.id)).toHaveLength(1)
})

test('invalid amount shows an error and saves nothing', async () => {
  const user = userEvent.setup()
  const { repo } = renderWithRepo(<Expenses />)
  await fill(user, '0', false)
  expect(await screen.findByRole('alert')).toHaveTextContent('Zadaj platnú sumu')
  expect(await repo.listTx()).toHaveLength(0)
})

test('a failed receipt upload keeps the expense and can be retried', async () => {
  const user = userEvent.setup()
  const mem = createMemoryRepo()
  let fail = true
  const repo: Repo = { ...mem, addReceipt: async (id, f) => { if (fail) throw new Error('net'); return mem.addReceipt(id, f) } }
  renderWithRepo(<Expenses />, repo)
  await fill(user)
  expect(await screen.findByText(/Doklad sa nenahral/)).toBeInTheDocument()
  const [t] = await mem.listTx()
  expect(t.cents).toBe(1240)
  expect(await mem.listReceipts(t.id)).toHaveLength(0)
  fail = false
  await user.click(screen.getByRole('button', { name: 'Skúsiť znova' }))
  await waitFor(async () => expect(await mem.listReceipts(t.id)).toHaveLength(1))
  expect(screen.queryByText(/Doklad sa nenahral/)).not.toBeInTheDocument()
})

test('deleting asks for confirmation', async () => {
  const user = userEvent.setup()
  const { repo } = renderWithRepo(<Expenses />)
  await fill(user, '5', false)
  await screen.findByText(/Lístky/)
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  await user.click(screen.getByRole('button', { name: /Zmazať/ }))
  expect(confirm).toHaveBeenCalled()
  expect(await repo.listTx()).toHaveLength(1)
  confirm.mockReturnValue(true)
  await user.click(screen.getByRole('button', { name: /Zmazať/ }))
  await waitFor(async () => expect(await repo.listTx()).toHaveLength(0))
})

test('an expense can be linked to an open collection', async () => {
  const user = userEvent.setup()
  const repo = createMemoryRepo()
  const funds = await repo.listFunds()
  const s = await repo.addStudent('Anka')
  const c = await repo.createCollection({ name: 'Výlet', centsPerChild: 700, fundId: funds[1].id, studentIds: [s.id] })
  renderWithRepo(<Expenses />, repo)
  await user.selectOptions(await screen.findByLabelText('Zbierka'), c.id)
  await fill(user, '3', false)
  await waitFor(async () => expect((await repo.listTx())[0]?.collectionId).toBe(c.id))
})

test('a double click on save creates only one expense', async () => {
  const user = userEvent.setup()
  const mem = createMemoryRepo()
  const repo: Repo = { ...mem, addExpense: async (i) => { await new Promise((r) => setTimeout(r, 30)); return mem.addExpense(i) } }
  renderWithRepo(<Expenses />, repo)
  await user.type(await screen.findByLabelText('Suma'), '5')
  await user.type(screen.getByLabelText('Popis'), 'Papier')
  await user.dblClick(screen.getByRole('button', { name: 'Uložiť výdavok' }))
  await waitFor(async () => expect(await mem.listTx()).toHaveLength(1))
  await new Promise((r) => setTimeout(r, 80))
  expect(await mem.listTx()).toHaveLength(1)
})

test('an empty date is rejected', async () => {
  const user = userEvent.setup()
  const { repo } = renderWithRepo(<Expenses />)
  await user.type(await screen.findByLabelText('Suma'), '5')
  await user.type(screen.getByLabelText('Popis'), 'Papier')
  await user.clear(screen.getByLabelText('Dátum'))
  await user.click(screen.getByRole('button', { name: 'Uložiť výdavok' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Zadaj dátum')
  expect(await repo.listTx()).toHaveLength(0)
})
