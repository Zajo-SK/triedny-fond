import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App, type AuthPort } from '../../src/app/App'
import { createMemoryRepo } from '../../src/data/memoryRepo'

const auth = (signedIn: boolean): AuthPort => ({ session: async () => signedIn, signIn: async () => {}, signOut: async () => {} })

async function open() {
  render(<App repo={createMemoryRepo()} auth={auth(true)} />)
  return within(await screen.findByRole('navigation'))
}

test('navigation has exactly Domov, Zbierky, Peniaze, Viac and starts on Domov', async () => {
  const nav = await open()
  expect(nav.getAllByRole('button').map((b) => b.textContent)).toEqual(['Domov', 'Zbierky', 'Peniaze', 'Viac'])
  expect(nav.getByRole('button', { name: 'Domov' })).toHaveAttribute('aria-current', 'page')
})

test('each tab becomes current when clicked', async () => {
  const user = userEvent.setup()
  const nav = await open()
  for (const name of ['Zbierky', 'Peniaze', 'Viac', 'Domov']) {
    await user.click(nav.getByRole('button', { name }))
    expect(nav.getByRole('button', { name })).toHaveAttribute('aria-current', 'page')
  }
})

test('the expense button shows on Domov, Zbierky, Peniaze but not on Viac', async () => {
  const user = userEvent.setup()
  const nav = await open()
  const fab = () => screen.queryByRole('button', { name: /Výdavok/ })
  for (const name of ['Domov', 'Zbierky', 'Peniaze']) {
    await user.click(nav.getByRole('button', { name }))
    expect(fab()).toBeInTheDocument()
  }
  await user.click(nav.getByRole('button', { name: 'Viac' }))
  expect(fab()).not.toBeInTheDocument()
})

test('the expense button opens the new-expense dialog', async () => {
  const user = userEvent.setup()
  await open()
  await user.click(screen.getByRole('button', { name: /Výdavok/ }))
  expect(screen.getByRole('dialog', { name: 'Nový výdavok' })).toBeInTheDocument()
})

test('Detail on Domov opens that collection in Zbierky', async () => {
  const user = userEvent.setup()
  const repo = createMemoryRepo()
  const [, te] = await repo.listFunds()
  const a = await repo.addStudent('Anka')
  await repo.createCollection({ name: 'Výlet', centsPerChild: 750, fundId: te.id, studentIds: [a.id] })
  render(<App repo={repo} auth={auth(true)} />)
  await user.click(await screen.findByRole('button', { name: 'Detail' }))
  expect(await screen.findByRole('button', { name: '← Späť' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: /Výlet/ })).toBeInTheDocument()
})
