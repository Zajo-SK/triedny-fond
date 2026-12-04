/** Parse user input like "7,50", "7.5", "7,5 €" into cents. Returns null if invalid, zero or negative. */
export function parseEuroInput(input: string): number | null {
  const s = input.replace(/[€\s ]/g, '').replace(',', '.')
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(s)
  if (!m) return null
  const cents = Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0') || 0)
  return cents > 0 ? cents : null
}

/** 750 -> "7,50 €" (non-breaking space before €). */
export function formatEur(cents: number): string {
  const sign = cents < 0 ? '-' : ''
  const abs = Math.abs(cents)
  const euros = Math.floor(abs / 100)
  const rest = String(abs % 100).padStart(2, '0')
  return `${sign}${euros},${rest} €`
}

/** 1000 -> "10,00" (no currency sign), for prefilling inputs. */
export function centsToInput(cents: number): string {
  return `${Math.floor(cents / 100)},${String(cents % 100).padStart(2, '0')}`
}
