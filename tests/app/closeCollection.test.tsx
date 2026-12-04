import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CollectionDetail } from '../../src/app/CollectionDetail'
import { createMemoryRepo } from '../../src/data/memoryRepo'
import { renderWithRepo } from './helpers'

const D = '2026-12-04'

async function spec(kids = 20, spent = 14000) {
  const repo = createMemoryRepo()
  const [tr, te] = await repo.listFunds()
  const students = []
  for (let i = 0; i < kids; i++) students.push(await repo.addStudent(`Žiak ${i}`))
  const c = await repo.createCollection({ name: 'Výlet', centsPerChild: 750, fundId: te.id, studentIds: students.map((s) => s.id) })
  for (const s of students) await repo.setPayment(c.id, s.id, true, D)
  await repo.addExpense({ fundId: te.id, cents: spent, date: D, description: 'Vstupné', collectionId: c.id })
  const spy = vi.spyOn(repo, 'closeCollection')
  return { repo, tr, te, c, spy }
}

afterEach(() => vi.restoreAllMocks())

test('shows the surplus (10,00 €) and transfers it to Tr. fond on confirm', async () => {
  const user = userEvent.setup()
  const { repo, tr, te, c, spy } = await spec()
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  renderWithRepo(<CollectionDetail id={c.id} onBack={() => {}} />, repo)
  await user.click(await screen.findByRole('button', { name: 'Uzatvoriť zbierku' }))
  expect(await screen.findByLabelText('Suma presunu')).toHaveValue('10,00')
  expect((screen.getByLabelText('Presunúť do fondu') as HTMLSelectElement).value).toBe(tr.id)
  await user.click(screen.getByRole('button', { name: 'Uzatvoriť a presunúť' }))
  expect(spy).toHaveBeenCalledWith(c.id, { toFundId: tr.id, cents: 1000, date: expect.any(String) }, expect.any(String))
  expect(await screen.findByText(/uzatvorená/)).toBeInTheDocument()
  expect(te.id).toBeTruthy()
})

test('the amount can be edited before confirming', async () => {
  const user = userEvent.setup()
  const { repo, tr, c, spy } = await spec()
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  renderWithRepo(<CollectionDetail id={c.id} onBack={() => {}} />, repo)
  await user.click(await screen.findByRole('button', { name: 'Uzatvoriť zbierku' }))
  const input = await screen.findByLabelText('Suma presunu')
  await user.clear(input)
  await user.type(input, '5')
  await user.click(screen.getByRole('button', { name: 'Uzatvoriť a presunúť' }))
  expect(spy).toHaveBeenCalledWith(c.id, expect.objectContaining({ toFundId: tr.id, cents: 500 }), expect.any(String))
})

test('an amount above the surplus is not sent', async () => {
  const user = userEvent.setup()
  const { repo, c, spy } = await spec()
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  renderWithRepo(<CollectionDetail id={c.id} onBack={() => {}} />, repo)
  await user.click(await screen.findByRole('button', { name: 'Uzatvoriť zbierku' }))
  const input = await screen.findByLabelText('Suma presunu')
  await user.clear(input)
  await user.type(input, '10,01')
  await user.click(screen.getByRole('button', { name: 'Uzatvoriť a presunúť' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('presahuje zvyšok')
  expect(spy).not.toHaveBeenCalled()
})

test('the source fund cannot be chosen as the target', async () => {
  const user = userEvent.setup()
  const { repo, te, c } = await spec()
  renderWithRepo(<CollectionDetail id={c.id} onBack={() => {}} />, repo)
  await user.click(await screen.findByRole('button', { name: 'Uzatvoriť zbierku' }))
  const select = await screen.findByLabelText('Presunúť do fondu')
  expect([...(select as HTMLSelectElement).options].map((o) => o.value)).not.toContain(te.id)
})

test('with a negative surplus only closing without a transfer is offered', async () => {
  const user = userEvent.setup()
  const { repo, c, spy } = await spec(2, 5000)
  renderWithRepo(<CollectionDetail id={c.id} onBack={() => {}} />, repo)
  await user.click(await screen.findByRole('button', { name: 'Uzatvoriť zbierku' }))
  expect(screen.queryByRole('button', { name: 'Uzatvoriť a presunúť' })).not.toBeInTheDocument()
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  await user.click(screen.getByRole('button', { name: 'Uzatvoriť bez presunu' }))
  expect(spy).toHaveBeenCalledWith(c.id, null, expect.any(String))
})

test('cancelling the confirmation does not close the collection', async () => {
  const user = userEvent.setup()
  const { repo, c, spy } = await spec()
  vi.spyOn(window, 'confirm').mockReturnValue(false)
  renderWithRepo(<CollectionDetail id={c.id} onBack={() => {}} />, repo)
  await user.click(await screen.findByRole('button', { name: 'Uzatvoriť zbierku' }))
  await user.click(await screen.findByRole('button', { name: 'Uzatvoriť a presunúť' }))
  expect(spy).not.toHaveBeenCalled()
})
