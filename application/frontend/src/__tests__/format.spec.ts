import { describe, expect, it } from 'vitest'
import { formatBusinessDate, formatIdr, formatNumber } from '@/core/utils/format'

describe('format utilities', () => {
  it('formats IDR values without decimal places', () => {
    expect(formatIdr(8928200)).toContain('8.928.200')
  })

  it('formats plain numbers with Indonesian thousand separators', () => {
    expect(formatNumber(16705323500)).toBe('16.705.323.500')
  })

  it('formats ISO business dates clearly', () => {
    expect(formatBusinessDate('2026-09-14')).toBe('14 Sep 2026')
  })
})
