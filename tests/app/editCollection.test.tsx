import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Collections } from '../../src/app/Collections'
import { createMemoryRepo } from '../../src/data/memoryRepo'
import { renderWithRepo } from './helpers'

const D = '2026-12-04'

async function seed() {
  const repo = createMemoryRepo()
  const [tr, te] = await repo.listFunds()
  const a = await repo.addStudent('Anka')
  const b = await repo.addStudent('Boris')
  const d = await repo.addStudent('Dana')
  const c = await repo.createCollection({ name: 'Výlet', centsPerChild: 750, fundId: te.id, studentIds: [a.id, b.id] })
  return { repo, tr, te, a, b, d, c }
}

async function openEdit(user: ReturnType<typeof userEvent.setup>, repo: Awaited<ReturnType<typeof seed>>['repo'], id: string) {
  renderWithRepo(<Collections initialOpenId={id} />, repo)
  await user.click(await screen.findByRole('button', { name: 'Upraviť zbierku' }))
  return screen.findByRole('dialog', { name: 'Upraviť zbierku' })
}

test('the pencil opens the sheet with the current values', async () => {
  const user = userEvent.setup()
  const { repo, c } = await seed()
  const dlg = await openEdit(user, repo, c.id)
  expect(within(dlg).getByLabelText('Názov')).toHaveValue('Výlet')
  expect(within(dlg).getByLabelText('Suma na dieťa')).toHaveValue('7,50')
})

test('renaming saves and the detail shows the new name', async () => {
  const user = userEvent.setup()
  const { repo, c } = await seed()
  const dlg = await openEdit(user, repo, c.id)
  await user.clear(within(dlg).getByLabelText('Názov'))
  await user.type(within(dlg).getByLabelText('Názov'), 'Výlet Zoo')
  await user.click(within(dlg).getByRole('button', { name: 'Uložiť zmeny' }))
  expect(await screen.findByRole('heading', { name: /Výlet Zoo/ })).toBeInTheDocument()
  expect((await repo.listCollections())[0].name).toBe('Výlet Zoo')
})

test('adding a child adds a bubble', async () => {
  const user = userEvent.setup()
  const { repo, c } = await seed()
  const dlg = await openEdit(user, repo, c.id)
  await user.click(within(dlg).getByRole('checkbox', { name: 'Dana' }))
  await user.click(within(dlg).getByRole('button', { name: 'Uložiť zmeny' }))
  expect(await screen.findByRole('button', { name: 'Dana' })).toBeInTheDocument()
})

test('after a payment amount, fund and the paid child are locked', async () => {
  const user = userEvent.setup()
  const { repo, a, c } = await seed()
  await repo.setPayment(c.id, a.id, true, D)
  const dlg = await openEdit(user, repo, c.id)
  expect(within(dlg).getByLabelText('Suma na dieťa')).toBeDisabled()
  expect(within(dlg).getByLabelText('Fond')).toBeDisabled()
  expect(within(dlg).getByRole('checkbox', { name: 'Anka' })).toBeDisabled()
  expect(within(dlg).getByRole('checkbox', { name: 'Boris' })).toBeEnabled()
  expect(within(dlg).getByText(/kým niekto zaplatil/)).toBeInTheDocument()
})

test('with no payment the amount can change and expected follows', async () => {
  const user = userEvent.setup()
  const { repo, c } = await seed()
  const dlg = await openEdit(user, repo, c.id)
  await user.clear(within(dlg).getByLabelText('Suma na dieťa'))
  await user.type(within(dlg).getByLabelText('Suma na dieťa'), '8')
  await user.click(within(dlg).getByRole('button', { name: 'Uložiť zmeny' }))
  expect(await screen.findByText(/z 16,00\s€/)).toBeInTheDocument()
})

test('deleting an empty collection asks for confirmation and returns to the list', async () => {
  const user = userEvent.setup()
  const { repo, c } = await seed()
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  const dlg = await openEdit(user, repo, c.id)
  await user.click(within(dlg).getByRole('button', { name: 'Zmazať zbierku' }))
  expect(await repo.listCollections()).toHaveLength(1)
  confirm.mockReturnValue(true)
  await user.click(within(dlg).getByRole('button', { name: 'Zmazať zbierku' }))
  await waitFor(async () => expect(await repo.listCollections()).toHaveLength(0))
  expect(await screen.findByRole('heading', { name: 'Zbierky' })).toBeInTheDocument()
  confirm.mockRestore()
})

test('deleting a collection with an expense explains why and deletes nothing', async () => {
  const user = userEvent.setup()
  const { repo, te, c } = await seed()
  await repo.addExpense({ fundId: te.id, cents: 500, date: D, description: 'Lístky', collectionId: c.id })
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
  const dlg = await openEdit(user, repo, c.id)
  await user.click(within(dlg).getByRole('button', { name: 'Zmazať zbierku' }))
  expect(await within(dlg).findByRole('alert')).toHaveTextContent(/nejde zmazať/)
  expect(await repo.listCollections()).toHaveLength(1)
  confirm.mockRestore()
})

test('a closed collection has no pencil', async () => {
  const { repo, c } = await seed()
  await repo.closeCollection(c.id, null, D)
  renderWithRepo(<Collections initialOpenId={c.id} />, repo)
  await screen.findByRole('heading', { name: /Výlet/ })
  expect(screen.queryByRole('button', { name: 'Upraviť zbierku' })).not.toBeInTheDocument()
})

test('the list creates a new collection from the "＋ Nová zbierka" sheet', async () => {
  const user = userEvent.setup()
  const repo = createMemoryRepo()
  await repo.addStudent('Anka')
  renderWithRepo(<Collections />, repo)
  await user.click(await screen.findByRole('button', { name: '＋ Nová zbierka' }))
  const dlg = await screen.findByRole('dialog', { name: 'Nová zbierka' })
  await user.type(within(dlg).getByLabelText('Názov zbierky'), 'Divadlo')
  await user.type(within(dlg).getByLabelText('Suma na dieťa'), '3')
  await user.click(within(dlg).getByRole('button', { name: 'Založiť zbierku' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(await screen.findByRole('button', { name: /Divadlo/ })).toBeInTheDocument()
})
