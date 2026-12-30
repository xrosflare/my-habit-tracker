import { describe, expect, it } from 'vitest'
import { describeDone } from './doneCount'

describe('describeDone', () => {
  it('no primeiro mês do hábito, diz só o número do mês', () => {
    expect(describeDone({ inMonth: 14, total: 14 }, '2026-12-20')).toBe('14ª vez em dezembro')
  })

  it('depois dele, diz também o número desde o início', () => {
    expect(describeDone({ inMonth: 14, total: 29 }, '2027-01-20')).toBe('14ª vez em janeiro, 29ª desde o início')
  })
})
