import { parseEuroInput, formatEur } from '../../src/domain/money'

test.each([
  ['7,50', 750],
  ['7.5', 750],
  ['7,5 €', 750],
  [' 12 ', 1200],
  ['0,05', 5],
])('parseEuroInput(%s)=%d', (i, c) => expect(parseEuroInput(i)).toBe(c))

test.each(['', 'abc', '0', '-3', '1,234'])('parseEuroInput(%s)=null', (i) =>
  expect(parseEuroInput(i)).toBeNull(),
)

test('formatEur', () => {
  expect(formatEur(750)).toBe('7,50 €')
  expect(formatEur(-50)).toBe('-0,50 €')
})

test('centsToInput gives an editable decimal string', async () => {
  const { centsToInput } = await import('../../src/domain/money')
  expect(centsToInput(1000)).toBe('10,00')
  expect(centsToInput(5)).toBe('0,05')
})
