import { addMoney, addQty, cmpMoney, docTotals, formatMoney, lineTotals, subMoney } from './money'

describe('money', () => {
  it('matches the server example (qty 2 x 10, 10% off, 20% tax)', () => {
    expect(lineTotals({ quantity: 2, unitPrice: '10.00', discountPercent: 10, tvaRate: 20 })).toEqual({ lineSubtotal: '18.00', discount: '2.00', tvaAmount: '3.60', lineTotal: '21.60' })
  })
  it('handles fractional quantities and rounds each line to cents', () => {
    expect(lineTotals({ quantity: '1.333', unitPrice: '0.25', tvaRate: 10 }).lineSubtotal).toBe('0.33')
    expect(lineTotals({ quantity: '0.5', unitPrice: '3.01', tvaRate: 0 }).lineSubtotal).toBe('1.51') // 1.505 rounds half up
  })
  it('sums documents from per-line rounded values', () => {
    const t = docTotals([{ quantity: 1, unitPrice: '0.10', tvaRate: 15 }, { quantity: 1, unitPrice: '0.10', tvaRate: 15 }])
    expect(t).toEqual({ subtotal: '0.20', discountTotal: '0.00', tvaTotal: '0.04', total: '0.24' }) // 0.015 rounds to 0.02 per line, then sums
  })
  it('does exact decimal arithmetic with no float drift', () => {
    expect(addMoney('0.10', '0.20')).toBe('0.30')
    expect(subMoney('1.00', '0.99')).toBe('0.01')
    expect(cmpMoney('10.00', '9.99')).toBe(1)
    expect(addMoney('-5.50', '2.25')).toBe('-3.25')
  })
  it('formats as USD', () => { expect(formatMoney('1234.5')).toBe('$1,234.50') })
})

describe('addQty', () => {
  it('adds and subtracts exactly, with no float noise', () => {
    expect(addQty('0.118', 1)).toBe('1.118') // 0.118 + 1 is 1.1179999999999999 in floats
    expect(addQty('0.128', 1)).toBe('1.128')
    expect(addQty('2.5', -0.5)).toBe('2')
    expect(addQty('1', 1)).toBe('2')
    expect(addQty('0.3', 0.001)).toBe('0.301')
  })
  it('never goes below zero and tolerates blank or odd input', () => {
    expect(addQty('0.25', -0.5)).toBe('0')
    expect(addQty('', 1)).toBe('1')
    expect(addQty('1e3', 1)).toBe('1001')
    expect(addQty('abc', 1)).toBe('1')
  })
})
