import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Students } from '../../src/app/Students'
import { createMemoryRepo } from '../../src/data/memoryRepo'
import { renderWithRepo } from './helpers'

test('adding a student shows them in the list', async () => {
  const user = userEvent.setup()
  renderWithRepo(<Students />)
  await user.type(await screen.findByLabelText('Meno žiaka'), 'Anka')
  await user.click(screen.getByRole('button', { name: 'Pridať' }))
  expect(await screen.findByText('Anka')).toBeInTheDocument()
})

test('an empty name is rejected', async () => {
  const user = userEvent.setup()
  const { repo } = renderWithRepo(<Students />)
  await user.type(await screen.findByLabelText('Meno žiaka'), '   ')
  await user.click(screen.getByRole('button', { name: 'Pridať' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Zadaj meno')
  expect(await repo.listStudents()).toHaveLength(0)
})

test('archiving moves a student into the archive section', async () => {
  const user = userEvent.setup()
  const repo = createMemoryRepo()
  await repo.addStudent('Anka')
  renderWithRepo(<Students />, repo)
  await user.click(await screen.findByRole('button', { name: 'Archivovať Anka' }))
  const archive = await screen.findByRole('region', { name: 'Archív' })
  expect(within(archive).getByText('Anka')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Archivovať Anka' })).not.toBeInTheDocument()
  await user.click(within(archive).getByRole('button', { name: 'Obnoviť Anka' }))
  expect(await screen.findByRole('button', { name: 'Archivovať Anka' })).toBeInTheDocument()
})

test('renaming a student updates the list', async () => {
  const user = userEvent.setup()
  const repo = createMemoryRepo()
  await repo.addStudent('Anka')
  renderWithRepo(<Students />, repo)
  await user.click(await screen.findByRole('button', { name: 'Premenovať Anka' }))
  const input = screen.getByLabelText('Nové meno')
  await user.clear(input)
  await user.type(input, 'Anna')
  await user.click(screen.getByRole('button', { name: 'Uložiť' }))
  expect(await screen.findByText('Anna')).toBeInTheDocument()
  expect(screen.queryByText('Anka')).not.toBeInTheDocument()
})
