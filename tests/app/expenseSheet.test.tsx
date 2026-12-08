import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ExpenseFab } from '../../src/app/ExpenseFab'
import { ExpenseSheet } from '../../src/app/ExpenseSheet'
import { RepoProvider } from '../../src/app/RepoContext'
import { createMemoryRepo } from '../../src/data/memoryRepo'
import type { Repo } from '../../src/data/repo'
import type { Tx } from '../../src/domain/types'

vi.mock('../../src/data/image', () => ({ resizeImage: async (f: Blob) => f, fitSize: () => ({ w: 1, h: 1 }) }))

const photo = (name = 'doklad.jpg') => new File(['x'], name, { type: 'image/jpeg' })
type User = ReturnType<typeof userEvent.setup>

function renderSheet(repo: Repo, props: Partial<React.ComponentProps<typeof ExpenseSheet>> = {}) {
  const onClose = vi.fn()
  const onSaved = vi.fn()
  render(<RepoProvider repo={repo}><ExpenseSheet onClose={onClose} onSaved={onSaved} {...props} /></RepoProvider>)
  return { onClose, onSaved }
}

async function fill(user: User, amount = '12,40', withPhoto = true) {
  await user.type(await screen.findByLabelText('Suma'), amount)
  await user.type(screen.getByLabelText('Popis'), 'Lístky')
  if (withPhoto) await user.upload(screen.getByLabelText(/Odfotiť doklad/), photo())
  await user.click(screen.getByRole('button', { name: 'Uložiť výdavok' }))
}

afterEach(() => { vi.restoreAllMocks(); localStorage.clear() })

test('saves an expense with a receipt photo, then closes', async () => {
  const user = userEvent.setup()
  const repo = createMemoryRepo()
  const { onClose, onSaved } = renderSheet(repo)
  await fill(user)
  await waitFor(() => expect(onClose).toHaveBeenCalled())
  expect(onSaved).toHaveBeenCalled()
  const [t] = await repo.listTx()
  expect(t).toMatchObject({ kind: 'expense', cents: 1240, source: 'manual', description: 'Lístky' })
  expect(await repo.listReceipts(t.id)).toHaveLength(1)
})

test('works without any photo (camera cancelled)', async () => {
  const user = userEvent.setup()
  const repo = createMemoryRepo()
  renderSheet(repo)
  await fill(user, '5', false)
  await waitFor(async () => expect(await repo.listTx()).toHaveLength(1))
  expect(await repo.listReceipts((await repo.listTx())[0].id)).toHaveLength(0)
})

test('invalid amount shows an error and saves nothing', async () => {
  const user = userEvent.setup()
  const repo = createMemoryRepo()
  renderSheet(repo)
  await fill(user, '0', false)
  expect(await screen.findByRole('alert')).toHaveTextContent('Zadaj platnú sumu')
  expect(await repo.listTx()).toHaveLength(0)
})

test('an empty date is rejected', async () => {
  const user = userEvent.setup()
  const repo = createMemoryRepo()
  renderSheet(repo)
  await user.type(await screen.findByLabelText('Suma'), '5')
  await user.type(screen.getByLabelText('Popis'), 'Papier')
  await user.clear(screen.getByLabelText('Dátum'))
  await user.click(screen.getByRole('button', { name: 'Uložiť výdavok' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Zadaj dátum')
  expect(await repo.listTx()).toHaveLength(0)
})

test('a failed upload keeps the saved expense and can be retried', async () => {
  const user = userEvent.setup()
  const mem = createMemoryRepo()
  let fail = true
  const repo: Repo = { ...mem, addReceipt: async (id, f) => { if (fail) throw new Error('net'); return mem.addReceipt(id, f) } }
  const { onClose, onSaved } = renderSheet(repo)
  await fill(user)
  expect(await screen.findByText(/Doklad sa nenahral/)).toBeInTheDocument()
  expect(onSaved).toHaveBeenCalled()
  expect(onClose).not.toHaveBeenCalled()
  expect(screen.queryByRole('button', { name: 'Uložiť výdavok' })).not.toBeInTheDocument()
  const [t] = await mem.listTx()
  expect(t.cents).toBe(1240)
  fail = false
  await user.click(screen.getByRole('button', { name: 'Skúsiť znova' }))
  await waitFor(async () => expect(await mem.listReceipts(t.id)).toHaveLength(1))
  await waitFor(() => expect(onClose).toHaveBeenCalled())
})

test('a double click on save creates only one expense', async () => {
  const user = userEvent.setup()
  const mem = createMemoryRepo()
  const repo: Repo = { ...mem, addExpense: async (i) => { await new Promise((r) => setTimeout(r, 30)); return mem.addExpense(i) } }
  renderSheet(repo)
  await user.type(await screen.findByLabelText('Suma'), '5')
  await user.type(screen.getByLabelText('Popis'), 'Papier')
  await user.dblClick(screen.getByRole('button', { name: 'Uložiť výdavok' }))
  await waitFor(async () => expect(await mem.listTx()).toHaveLength(1))
  await new Promise((r) => setTimeout(r, 80))
  expect(await mem.listTx()).toHaveLength(1)
})

test('choosing a collection switches the fund; the last used fund is remembered', async () => {
  const user = userEvent.setup()
  const repo = createMemoryRepo()
  const funds = await repo.listFunds()
  const s = await repo.addStudent('Anka')
  const c = await repo.createCollection({ name: 'Výlet', centsPerChild: 700, fundId: funds[1].id, studentIds: [s.id] })
  const first = renderSheet(repo)
  await user.selectOptions(await screen.findByLabelText('Zbierka'), c.id)
  expect(screen.getByLabelText('Fond')).toHaveValue(funds[1].id)
  await fill(user, '3', false)
  await waitFor(() => expect(first.onClose).toHaveBeenCalled())
  expect((await repo.listTx())[0]).toMatchObject({ collectionId: c.id, fundId: funds[1].id })
  expect(localStorage.getItem('lastFundId')).toBe(funds[1].id)
})

test('the last used fund is the default next time', async () => {
  const repo = createMemoryRepo()
  const funds = await repo.listFunds()
  localStorage.setItem('lastFundId', funds[1].id)
  renderSheet(repo)
  await waitFor(() => expect(screen.getByLabelText('Fond')).toHaveValue(funds[1].id))
})

async function existing(repo: Repo): Promise<Tx> {
  const [tr] = await repo.listFunds()
  return repo.addExpense({ fundId: tr.id, cents: 1000, date: '2026-12-01', description: 'Papier', collectionId: null })
}

test('edit mode updates the expense', async () => {
  const user = userEvent.setup()
  const repo = createMemoryRepo()
  const tx = await existing(repo)
  const { onClose } = renderSheet(repo, { expense: tx })
  const amount = await screen.findByLabelText('Suma')
  expect(amount).toHaveValue('10,00')
  await user.clear(amount)
  await user.type(amount, '12,5')
  await user.clear(screen.getByLabelText('Popis'))
  await user.type(screen.getByLabelText('Popis'), 'Papier A4')
  await user.click(screen.getByRole('button', { name: 'Uložiť zmeny' }))
  await waitFor(() => expect(onClose).toHaveBeenCalled())
  expect((await repo.listTx())[0]).toMatchObject({ cents: 1250, description: 'Papier A4' })
})

test('edit mode deletes only after confirmation', async () => {
  const user = userEvent.setup()
  const repo = createMemoryRepo()
  const tx = await existing(repo)
  const { onClose } = renderSheet(repo, { expense: tx })
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  await user.click(await screen.findByRole('button', { name: 'Zmazať výdavok' }))
  expect(await repo.listTx()).toHaveLength(1)
  confirm.mockReturnValue(true)
  await user.click(screen.getByRole('button', { name: 'Zmazať výdavok' }))
  await waitFor(async () => expect(await repo.listTx()).toHaveLength(0))
  expect(onClose).toHaveBeenCalled()
})

test('edit mode can add a receipt later', async () => {
  const user = userEvent.setup()
  const repo = createMemoryRepo()
  const tx = await existing(repo)
  await repo.addReceipt(tx.id, photo('stary.jpg'))
  renderSheet(repo, { expense: tx })
  await user.upload(await screen.findByLabelText(/Odfotiť doklad/), photo('novy.jpg'))
  await user.click(screen.getByRole('button', { name: 'Uložiť zmeny' }))
  await waitFor(async () => expect(await repo.listReceipts(tx.id)).toHaveLength(2))
})

test('edit mode removes an existing receipt', async () => {
  const user = userEvent.setup()
  const repo = createMemoryRepo()
  const tx = await existing(repo)
  await repo.addReceipt(tx.id, photo())
  renderSheet(repo, { expense: tx })
  await user.click(await screen.findByRole('button', { name: 'Odstrániť doklad' }))
  await waitFor(async () => expect(await repo.listReceipts(tx.id)).toHaveLength(0))
})

test('the fab opens only the sheet (no camera), and a photo can be added inside it', async () => {
  const user = userEvent.setup()
  const repo = createMemoryRepo()
  const onSaved = vi.fn()
  render(<RepoProvider repo={repo}><ExpenseFab onSaved={onSaved} /></RepoProvider>)
  await user.click(screen.getByRole('button', { name: /Výdavok/ }))
  expect(await screen.findByRole('dialog', { name: 'Nový výdavok' })).toBeInTheDocument()
  expect(screen.queryByLabelText('Rýchla fotka dokladu')).toBeNull()
  await user.upload(screen.getByLabelText(/Odfotiť doklad/), photo())
  await user.type(await screen.findByLabelText('Suma'), '4')
  await user.type(screen.getByLabelText('Popis'), 'Lepidlo')
  await user.click(screen.getByRole('button', { name: 'Uložiť výdavok' }))
  await waitFor(async () => expect(await repo.listTx()).toHaveLength(1))
  const [t] = await repo.listTx()
  await waitFor(async () => expect(await repo.listReceipts(t.id)).toHaveLength(1))
  expect(onSaved).toHaveBeenCalled()
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
})
