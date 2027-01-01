import { describe, expect, it } from 'vitest'
import type { HabitHistory } from '../api/types'
import { GYM } from '../test/habits'
import { firstYear, summarizeYear } from './yearSummary'

const TODAY = '2026-04-10'

const habit = (createdAt: string, months: Record<string, number> = {}): HabitHistory => ({
  ...GYM,
  createdAt,
  // Os primeiros dias de cada mês.
  days: Object.entries(months)
    .sort()
    .flatMap(([month, count]) => Array.from({ length: count }, (_, index) => `${month}-0${index + 1}`)),
})

const countsOf = (history: HabitHistory, year: string) =>
  summarizeYear(history, year, TODAY)?.months.map(({ count }) => count)

describe('summarizeYear', () => {
  it('conta do mês da criação até o mês atual; o resto fica sem registro', () => {
    const history = habit('2026-02-10T12:00:00Z', { '2026-02': 5, '2026-04': 2 })

    expect(countsOf(history, '2026')).toEqual([null, 5, 0, 2, ...Array<null>(8).fill(null)])
    expect(summarizeYear(history, '2026', TODAY)).toMatchObject({ createdOn: '2026-02-10', inYear: 7, total: 7 })
  })

  it('separa o ano do total', () => {
    const history = habit('2025-11-01T12:00:00Z', { '2025-11': 4, '2025-12': 6, '2026-01': 3 })

    expect(summarizeYear(history, '2025', TODAY)).toMatchObject({ inYear: 10, total: 13 })
    expect(summarizeYear(history, '2026', TODAY)).toMatchObject({ inYear: 3, total: 13 })
  })

  it('dias marcados de antes da criação também contam, e a história começa neles', () => {
    const history = habit('2026-03-03T12:00:00Z', { '2025-12': 1 })

    expect(countsOf(history, '2025')).toEqual([...Array<null>(11).fill(null), 1])
    expect(countsOf(history, '2026')?.slice(0, 5)).toEqual([0, 0, 0, 0, null])
  })

  it('num hábito arquivado, os meses depois do arquivamento ficam sem registro', () => {
    const archived = { ...habit('2026-01-10T12:00:00Z', { '2026-01': 3 }), archivedAt: '2026-02-15T12:00:00Z' }

    expect(countsOf(archived, '2026')?.slice(0, 5)).toEqual([3, 0, null, null, null])
    expect(summarizeYear(archived, '2026', TODAY)).toMatchObject({ archivedOn: '2026-02-15', inYear: 3 })
    expect(summarizeYear(habit('2026-01-10T12:00:00Z'), '2026', TODAY)).toMatchObject({ archivedOn: null })
  })

  it('não existe resumo de um ano antes do começo', () => {
    expect(summarizeYear(habit('2026-01-01T12:00:00Z'), '2025', TODAY)).toBeNull()
  })
})

describe('firstYear', () => {
  it('é o ano da história mais antiga', () => {
    const older = habit('2025-05-01T12:00:00Z', { '2024-12': 1 })

    expect(firstYear([habit('2026-01-01T12:00:00Z'), older], '2026')).toBe('2024')
  })

  it('sem hábitos, é o ano atual', () => {
    expect(firstYear([], '2026')).toBe('2026')
  })
})
