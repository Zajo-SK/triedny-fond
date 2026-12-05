import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Collections } from '../../src/app/Collections'
import { createMemoryRepo } from '../../src/data/memoryRepo'
import { renderWithRepo } from './helpers'

async function seed() {
  const repo = createMemoryRepo()
  const funds = await repo.listFunds()
  const a = await repo.addStudent('Anka')
  const b = await repo.addStudent('Boris')
  const c = await repo.createCollection({
    name: 'Výlet', centsPerChild: 750, fundId: funds[1].id, studentIds: [a.id, b.id],
  })
  return { repo, funds, a, b, c }
}

afterEach(() => vi.restoreAllMocks())

test('creating a collection with "7,5" stores 750 cents for all active students', async () => {
  const user = userEvent.setup()
  const repo = createMemoryRepo()
  await repo.addStudent('Anka')
  await repo.addStudent('Boris')
  renderWithRepo(<Collections />, repo)
  await user.click(await screen.findByRole('button', { name: '＋ Nová zbierka' }))
  await user.type(await screen.findByLabelText('Názov zbierky'), 'Divadlo')
  await user.type(screen.getByLabelText('Suma na dieťa'), '7,5')
  await user.click(screen.getByRole('button', { name: 'Založiť zbierku' }))
  expect(await screen.findByRole('button', { name: /Divadlo/ })).toBeInTheDocument()
  const [c] = await repo.listCollections()
  expect(c).toMatchObject({ name: 'Divadlo', centsPerChild: 750 })
  expect(c.studentIds).toHaveLength(2)
})

test('invalid amount shows an error and creates nothing', async () => {
  const user = userEvent.setup()
  const repo = createMemoryRepo()
  await repo.addStudent('Anka')
  renderWithRepo(<Collections />, repo)
  await user.click(await screen.findByRole('button', { name: '＋ Nová zbierka' }))
  await user.type(await screen.findByLabelText('Názov zbierky'), 'Divadlo')
  await user.type(screen.getByLabelText('Suma na dieťa'), 'abc')
  await user.click(screen.getByRole('button', { name: 'Založiť zbierku' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Zadaj platnú sumu')
  expect(await repo.listCollections()).toHaveLength(0)
})

test('a deselected student is not part of the collection', async () => {
  const user = userEvent.setup()
  const repo = createMemoryRepo()
  await repo.addStudent('Anka')
  await repo.addStudent('Boris')
  renderWithRepo(<Collections />, repo)
  await user.click(await screen.findByRole('button', { name: '＋ Nová zbierka' }))
  await user.type(await screen.findByLabelText('Názov zbierky'), 'Divadlo')
  await user.type(screen.getByLabelText('Suma na dieťa'), '3')
  await user.click(screen.getByRole('checkbox', { name: 'Boris' }))
  await user.click(screen.getByRole('button', { name: 'Založiť zbierku' }))
  await screen.findByRole('button', { name: /Divadlo/ })
  expect((await repo.listCollections())[0].studentIds).toHaveLength(1)
})

test('ticking a student records a payment and updates the header', async () => {
  const user = userEvent.setup()
  const { repo } = await seed()
  renderWithRepo(<Collections />, repo)
  await user.click(await screen.findByRole('button', { name: /Výlet/ }))
  expect(await screen.findByText(/Vyzbieralo sa 0,00\s€ z 15,00\s€, chýba 2/)).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Anka' }))
  expect(await screen.findByText(/Vyzbieralo sa 7,50\s€ z 15,00\s€, chýba 1/)).toBeInTheDocument()
  expect((await repo.listTx())).toHaveLength(1)
})

test('unticking asks for confirmation and cancelling keeps the payment', async () => {
  const user = userEvent.setup()
  const { repo, a, c } = await seed()
  await repo.setPayment(c.id, a.id, true, '2026-12-04')
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  renderWithRepo(<Collections />, repo)
  await user.click(await screen.findByRole('button', { name: /Výlet/ }))
  await user.click(await screen.findByRole('button', { name: 'Anka' }))
  expect(confirm).toHaveBeenCalled()
  expect(await repo.listTx()).toHaveLength(1)
  confirm.mockReturnValue(true)
  await user.click(screen.getByRole('button', { name: 'Anka' }))
  expect(await screen.findByText(/Vyzbieralo sa 0,00/)).toBeInTheDocument()
  expect(await repo.listTx()).toHaveLength(0)
})

test('a double click on a student creates at most one payment', async () => {
  const user = userEvent.setup()
  const { repo } = await seed()
  renderWithRepo(<Collections />, repo)
  await user.click(await screen.findByRole('button', { name: /Výlet/ }))
  const box = await screen.findByRole('button', { name: 'Anka' })
  await user.dblClick(box)
  expect((await repo.listTx()).length).toBeLessThanOrEqual(1)
})

test('in a closed collection the checkboxes are disabled', async () => {
  const user = userEvent.setup()
  const { repo, a, c } = await seed()
  await repo.setPayment(c.id, a.id, true, '2026-12-04')
  await repo.closeCollection(c.id, null, '2026-12-04')
  renderWithRepo(<Collections />, repo)
  await user.click(await screen.findByRole('button', { name: /Výlet/ }))
  expect(await screen.findByRole('button', { name: 'Anka' })).toBeDisabled()
})

test('a double click on "Založiť zbierku" creates only one collection', async () => {
  const user = userEvent.setup()
  const mem = createMemoryRepo()
  await mem.addStudent('Anka')
  const repo = { ...mem, createCollection: async (i: Parameters<typeof mem.createCollection>[0]) => { await new Promise((r) => setTimeout(r, 30)); return mem.createCollection(i) } }
  renderWithRepo(<Collections />, repo)
  await user.click(await screen.findByRole('button', { name: '＋ Nová zbierka' }))
  await user.type(await screen.findByLabelText('Názov zbierky'), 'Divadlo')
  await user.type(screen.getByLabelText('Suma na dieťa'), '3')
  await user.dblClick(screen.getByRole('button', { name: 'Založiť zbierku' }))
  await new Promise((r) => setTimeout(r, 100))
  expect(await mem.listCollections()).toHaveLength(1)
})
