import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Settings } from '../../src/app/Settings'
import { renderWithRepo } from './helpers'

test('the export button downloads a dated zip', async () => {
  const user = userEvent.setup()
  const download = vi.fn()
  renderWithRepo(<Settings onSignOut={() => {}} download={download} fetchBytes={async () => new Uint8Array()} />)
  await user.click(await screen.findByRole('button', { name: 'Stiahnuť všetky údaje' }))
  await vi.waitFor(() => expect(download).toHaveBeenCalled())
  expect(download.mock.calls[0][0]).toBeInstanceOf(Blob)
  expect(download.mock.calls[0][1]).toMatch(/^triedny-fond-\d{4}-\d{2}-\d{2}\.zip$/)
})

test('sign out calls the handler', async () => {
  const user = userEvent.setup()
  const out = vi.fn()
  renderWithRepo(<Settings onSignOut={out} download={() => {}} fetchBytes={async () => new Uint8Array()} />)
  await user.click(await screen.findByRole('button', { name: 'Odhlásiť' }))
  expect(out).toHaveBeenCalled()
})
