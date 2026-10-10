import { formatDate, parseTs } from './dates'

describe('dates', () => {
  it('parses the backend timestamp format', () => {
    expect(parseTs('2026-10-06 14:51:10.522728+00').toISOString()).toBe('2026-10-06T14:51:10.522Z')
  })
  it('formats plain dates without timezone shifts', () => { expect(formatDate('2026-10-07')).toBe('Oct 7, 2026') })
})
