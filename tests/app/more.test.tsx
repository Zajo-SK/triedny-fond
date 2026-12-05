import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { More } from '../../src/app/More'
import { createMemoryRepo } from '../../src/data/memoryRepo'
import { renderWithRepo } from './helpers'

test('lists Žiaci and Nastavenia', async () => {
  renderWithRepo(<More onSignOut={() => {}} />)
  expect(await screen.findByRole('button', { name: 'Žiaci' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Nastavenia' })).toBeInTheDocument()
})

test('Žiaci shows the student list and ← Späť returns to the menu', async () => {
  const user = userEvent.setup()
  const repo = createMemoryRepo()
  await repo.addStudent('Anka')
  renderWithRepo(<More onSignOut={() => {}} />, repo)
  await user.click(await screen.findByRole('button', { name: 'Žiaci' }))
  expect(await screen.findByText('Anka')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: '← Späť' }))
  expect(await screen.findByRole('button', { name: 'Nastavenia' })).toBeInTheDocument()
})

test('Nastavenia has export and sign-out', async () => {
  const user = userEvent.setup()
  const onSignOut = vi.fn()
  renderWithRepo(<More onSignOut={onSignOut} />)
  await user.click(await screen.findByRole('button', { name: 'Nastavenia' }))
  expect(screen.getByRole('button', { name: 'Stiahnuť všetky údaje' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Odhlásiť' }))
  expect(onSignOut).toHaveBeenCalled()
})

test('a double click on adding a student creates only one student', async () => {
  const user = userEvent.setup()
  const mem = createMemoryRepo()
  const repo = { ...mem, addStudent: async (n: string) => { await new Promise((r) => setTimeout(r, 30)); return mem.addStudent(n) } }
  renderWithRepo(<More onSignOut={() => {}} />, repo)
  await user.click(await screen.findByRole('button', { name: 'Žiaci' }))
  await user.type(await screen.findByLabelText('Meno žiaka'), 'Anka')
  await user.dblClick(screen.getByRole('button', { name: 'Pridať' }))
  await new Promise((r) => setTimeout(r, 100))
  expect(await mem.listStudents()).toHaveLength(1)
})
