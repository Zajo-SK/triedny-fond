import { screen } from '@testing-library/react'
import { Overview } from '../../src/app/Overview'
import { createMemoryRepo } from '../../src/data/memoryRepo'
import { renderWithRepo } from './helpers'

const D = '2026-12-04'

test('spec example shows 7,00 € per child with the numbers behind it', async () => {
  const repo = createMemoryRepo()
  const [, te] = await repo.listFunds()
  const kids = []
  for (let i = 0; i < 20; i++) kids.push(await repo.addStudent(`Ž${i}`))
  const c = await repo.createCollection({ name: 'Výlet', centsPerChild: 750, fundId: te.id, studentIds: kids.map((k) => k.id) })
  for (const k of kids) await repo.setPayment(c.id, k.id, true, D)
  await repo.addExpense({ fundId: te.id, cents: 14000, date: D, description: 'Vstupné', collectionId: c.id })
  renderWithRepo(<Overview />, repo)
  const box = await screen.findByRole('group', { name: 'Zbierka Výlet' })
  expect(box).toHaveTextContent(/7,00\s€ na dieťa \(140,00\s€ ÷ 20 detí\)/)
  const fund = screen.getByRole('group', { name: 'Fond Terénne dni' })
  expect(fund).toHaveTextContent(/7,00\s€ na dieťa \(140,00\s€ ÷ 20 detí\)/)
})

test('a collection without participants shows a dash instead of NaN', async () => {
  const repo = createMemoryRepo()
  const [, te] = await repo.listFunds()
  await repo.createCollection({ name: 'Prázdna', centsPerChild: 100, fundId: te.id, studentIds: [] })
  renderWithRepo(<Overview />, repo)
  const box = await screen.findByRole('group', { name: 'Zbierka Prázdna' })
  expect(box).toHaveTextContent('–')
  expect(box).not.toHaveTextContent('NaN')
})

test('a fund with no active students shows a dash', async () => {
  renderWithRepo(<Overview />)
  const fund = await screen.findByRole('group', { name: 'Fond Tr. fond' })
  expect(fund).toHaveTextContent('–')
})
