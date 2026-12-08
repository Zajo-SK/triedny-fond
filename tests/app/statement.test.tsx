import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { More } from '../../src/app/More'
import { Statement } from '../../src/app/Statement'
import { createMemoryRepo } from '../../src/data/memoryRepo'
import { renderWithRepo } from './helpers'

async function seed() {
  const repo = createMemoryRepo()
  const [tr, te] = await repo.listFunds()
  await repo.addIncome({ fundId: tr.id, cents: 20000, date: '2026-09-10', description: 'Príspevok', studentId: null })
  await repo.addExpense({ fundId: tr.id, cents: 5000, date: '2026-10-05', description: 'Papier', collectionId: null })
  await repo.addIncome({ fundId: te.id, cents: 1000, date: '2026-10-06', description: 'Dar', studentId: null })
  return { repo, tr, te }
}

test('shows a table per fund with running balance and totals', async () => {
  const { repo } = await seed()
  renderWithRepo(<Statement />, repo)
  const g = await screen.findByRole('group', { name: 'Výpis Tr. fond' })
  expect(within(g).getByText('Papier')).toBeInTheDocument()
  const rows = within(g).getAllByRole('row')
  expect(rows[rows.length - 1]).toHaveTextContent(/Spolu.*200,00.*50,00.*150,00/)
  expect(screen.getByRole('group', { name: 'Výpis Terénne dni' })).toBeInTheDocument()
})

test('fund and start date filters the printout and adds opening balance', async () => {
  const user = userEvent.setup()
  const { repo, tr } = await seed()
  renderWithRepo(<Statement />, repo)
  await user.selectOptions(await screen.findByLabelText('Fond'), tr.id)
  expect(screen.queryByRole('group', { name: 'Výpis Terénne dni' })).toBeNull()
  await user.type(screen.getByLabelText('Od'), '2026-10-01')
  const g = screen.getByRole('group', { name: 'Výpis Tr. fond' })
  expect(within(g).getByText('Počiatočný stav')).toBeInTheDocument()
  expect(within(g).queryByText('Príspevok')).toBeNull()
  expect(within(g).getAllByRole('row').pop()).toHaveTextContent(/150,00/)
})

test('print button calls print and csv downloads one file per fund', async () => {
  const user = userEvent.setup()
  const { repo } = await seed()
  const print = vi.fn()
  const download = vi.fn()
  renderWithRepo(<Statement print={print} download={download} />, repo)
  await user.click(await screen.findByRole('button', { name: /Vytlačiť/ }))
  expect(print).toHaveBeenCalledTimes(1)
  await user.click(screen.getByRole('button', { name: 'Stiahnuť pre Excel' }))
  expect(download).toHaveBeenCalledTimes(2)
  expect(download.mock.calls[0][1]).toMatch(/^vypis-tr-fond-\d{4}-\d{2}-\d{2}\.csv$/)
})

test('reversed dates show an error', async () => {
  const user = userEvent.setup()
  const { repo } = await seed()
  renderWithRepo(<Statement />, repo)
  await user.type(await screen.findByLabelText('Od'), '2026-11-01')
  await user.type(screen.getByLabelText('Do'), '2026-10-01')
  expect(screen.getByRole('alert')).toHaveTextContent('skôr')
})

test('is reachable from the More menu', async () => {
  const user = userEvent.setup()
  const { repo } = await seed()
  renderWithRepo(<More onSignOut={() => {}} />, repo)
  await user.click(screen.getByRole('button', { name: /Výpis na tlač/ }))
  expect(await screen.findByRole('group', { name: 'Výpis Tr. fond' })).toBeInTheDocument()
})
