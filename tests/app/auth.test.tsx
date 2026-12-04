import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App, type AuthPort } from '../../src/app/App'
import { createMemoryRepo } from '../../src/data/memoryRepo'

const makeAuth = (signedIn: boolean, signIn?: AuthPort['signIn']): AuthPort => ({
  session: async () => signedIn,
  signIn: signIn ?? (async () => {}),
  signOut: async () => {},
})

test('without a session only the login form is shown', async () => {
  render(<App repo={createMemoryRepo()} auth={makeAuth(false)} />)
  expect(await screen.findByLabelText('E-mail')).toBeInTheDocument()
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
})

test('successful sign-in shows the navigation', async () => {
  const user = userEvent.setup()
  render(<App repo={createMemoryRepo()} auth={makeAuth(false)} />)
  await user.type(await screen.findByLabelText('E-mail'), 'a@b.sk')
  await user.type(screen.getByLabelText('Heslo'), 'x')
  await user.click(screen.getByRole('button', { name: 'Prihlásiť' }))
  const nav = await screen.findByRole('navigation')
  expect(nav).toHaveTextContent('Zbierky')
  expect(nav).toHaveTextContent('Výdavky')
})

test('wrong password shows a Slovak error', async () => {
  const user = userEvent.setup()
  const auth = makeAuth(false, async () => { throw new Error('bad') })
  render(<App repo={createMemoryRepo()} auth={auth} />)
  await user.type(await screen.findByLabelText('E-mail'), 'a@b.sk')
  await user.type(screen.getByLabelText('Heslo'), 'x')
  await user.click(screen.getByRole('button', { name: 'Prihlásiť' }))
  expect(await screen.findByText('Nesprávny e-mail alebo heslo')).toBeInTheDocument()
})

test('an existing session skips the login', async () => {
  render(<App repo={createMemoryRepo()} auth={makeAuth(true)} />)
  expect(await screen.findByRole('navigation')).toBeInTheDocument()
})
