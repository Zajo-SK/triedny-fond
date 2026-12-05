import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Home } from '../../src/app/Home'
import { createMemoryRepo } from '../../src/data/memoryRepo'
import type { Repo } from '../../src/data/repo'
import { renderWithRepo } from './helpers'

const D = '2026-12-04'

async function seed(kids = ['Anka', 'Boris']) {
  const repo = createMemoryRepo()
  const [tr, te] = await repo.listFunds()
  const students = []
  for (const k of kids) students.push(await repo.addStudent(k))
  const c = await repo.createCollection({ name: 'Výlet', centsPerChild: 750, fundId: te.id, studentIds: students.map((s) => s.id) })
  return { repo, tr, te, students, c }
}

test('shows both fund balances', async () => {
  const { repo, tr } = await seed()
  await repo.addIncome({ fundId: tr.id, cents: 8450, date: D, description: 'Príspevok', studentId: null })
  renderWithRepo(<Home onOpenCollection={() => {}} />, repo)
  expect(await screen.findByRole('group', { name: 'Zostatok Tr. fond' })).toHaveTextContent(/84,50/)
  expect(screen.getByRole('group', { name: 'Zostatok Terénne dni' })).toHaveTextContent(/0,00/)
})

test('the main collection is the newest open one, the others are rows that open their detail', async () => {
  const { repo, te, students } = await seed()
  await repo.createCollection({ name: 'Zošity', centsPerChild: 400, fundId: te.id, studentIds: students.map((s) => s.id) })
  const onOpen = vi.fn()
  const user = userEvent.setup()
  renderWithRepo(<Home onOpenCollection={onOpen} />, repo)
  expect(await screen.findByRole('heading', { name: /Zošity/ })).toBeInTheDocument()
  const rows = screen.getAllByRole('button', { name: /Výlet/ })
  expect(rows).toHaveLength(1)
  await user.click(rows[0])
  expect(onOpen).toHaveBeenCalledWith((await repo.listCollections()).find((c) => c.name === 'Výlet')!.id)
})

test('tapping a name records exactly one payment and marks the bubble', async () => {
  const user = userEvent.setup()
  const { repo } = await seed()
  renderWithRepo(<Home onOpenCollection={() => {}} />, repo)
  const bubble = await screen.findByRole('button', { name: 'Anka' })
  expect(bubble).toHaveAttribute('aria-pressed', 'false')
  await user.click(bubble)
  await waitFor(() => expect(screen.getByRole('button', { name: 'Anka' })).toHaveAttribute('aria-pressed', 'true'))
  expect(await repo.listTx()).toHaveLength(1)
  expect(await screen.findByText(/Vyzbieralo sa 7,50\s€ z 15,00\s€, chýba 1/)).toBeInTheDocument()
})

test('un-paying asks for confirmation first', async () => {
  const user = userEvent.setup()
  const { repo, students, c } = await seed()
  await repo.setPayment(c.id, students[0].id, true, D)
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  renderWithRepo(<Home onOpenCollection={() => {}} />, repo)
  await user.click(await screen.findByRole('button', { name: 'Anka' }))
  expect(confirm).toHaveBeenCalled()
  expect(await repo.listTx()).toHaveLength(1)
  confirm.mockReturnValue(true)
  await user.click(screen.getByRole('button', { name: 'Anka' }))
  await waitFor(async () => expect(await repo.listTx()).toHaveLength(0))
  confirm.mockRestore()
})

test('a rapid second tap does not create a duplicate payment', async () => {
  const user = userEvent.setup()
  const { repo: mem } = await seed()
  const repo: Repo = { ...mem, setPayment: async (...a) => { await new Promise((r) => setTimeout(r, 30)); return mem.setPayment(...a) } }
  renderWithRepo(<Home onOpenCollection={() => {}} />, repo)
  await user.dblClick(await screen.findByRole('button', { name: 'Anka' }))
  await new Promise((r) => setTimeout(r, 100))
  expect(await mem.listTx()).toHaveLength(1)
})

test('without an open collection it explains what to do instead of failing', async () => {
  const repo = createMemoryRepo()
  renderWithRepo(<Home onOpenCollection={() => {}} />, repo)
  expect(await screen.findByText('Žiadna otvorená zbierka')).toBeInTheDocument()
})

test('an open collection with zero students does not crash', async () => {
  const repo = createMemoryRepo()
  const [, te] = await repo.listFunds()
  await repo.createCollection({ name: 'Prázdna', centsPerChild: 100, fundId: te.id, studentIds: [] })
  renderWithRepo(<Home onOpenCollection={() => {}} />, repo)
  expect(await screen.findByRole('heading', { name: /Prázdna/ })).toBeInTheDocument()
})

test('shows the 5 latest movements newest first', async () => {
  const repo = createMemoryRepo()
  const [tr] = await repo.listFunds()
  for (let i = 1; i <= 7; i++) {
    await repo.addIncome({ fundId: tr.id, cents: i * 100, date: `2026-12-0${i}`, description: `Pohyb ${i}`, studentId: null })
  }
  renderWithRepo(<Home onOpenCollection={() => {}} />, repo)
  const list = await screen.findByRole('list', { name: 'Posledné pohyby' })
  const items = within(list).getAllByRole('listitem')
  expect(items).toHaveLength(5)
  expect(items[0]).toHaveTextContent('Pohyb 7')
  expect(items[4]).toHaveTextContent('Pohyb 3')
})

test('30 students with a long name render', async () => {
  const kids = Array.from({ length: 30 }, (_, i) => `Žiak ${i} s veľmi dlhým priezviskom Nejakým`)
  const { repo } = await seed(kids)
  renderWithRepo(<Home onOpenCollection={() => {}} />, repo)
  expect(await screen.findAllByRole('button', { name: /Žiak \d+ s veľmi/ })).toHaveLength(30)
})
