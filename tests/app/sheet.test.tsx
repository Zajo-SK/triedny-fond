import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Sheet } from '../../src/app/ui/Sheet'

test('renders a dialog named by its title with its children', () => {
  render(<Sheet title="Nový výdavok" onClose={() => {}}><p>obsah</p></Sheet>)
  expect(screen.getByRole('dialog', { name: 'Nový výdavok' })).toBeInTheDocument()
  expect(screen.getByText('obsah')).toBeInTheDocument()
})

test('Escape and the close button call onClose', async () => {
  const user = userEvent.setup()
  const onClose = vi.fn()
  render(<Sheet title="X" onClose={onClose}>a</Sheet>)
  await user.keyboard('{Escape}')
  await user.click(screen.getByRole('button', { name: 'Zavrieť' }))
  expect(onClose).toHaveBeenCalledTimes(2)
})

test('clicking the backdrop closes, clicking inside does not', async () => {
  const user = userEvent.setup()
  const onClose = vi.fn()
  render(<Sheet title="X" onClose={onClose}><p>obsah</p></Sheet>)
  await user.click(screen.getByText('obsah'))
  expect(onClose).not.toHaveBeenCalled()
  await user.click(screen.getByTestId('sheet-backdrop'))
  expect(onClose).toHaveBeenCalledTimes(1)
})
