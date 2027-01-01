import { describe, expect, it } from 'vitest'
import type { HabitExcuse, HabitHistory } from '../api/types'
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

const summarize = (history: HabitHistory, year: string, excuses: HabitExcuse[] = []) =>
  summarizeYear(history, excuses, year, TODAY)
const countsOf = (history: HabitHistory, year: string) =>
  summarize(history, year)?.months.map(({ count }) => count)

describe('summarizeYear', () => {
  it('conta do mês da criação até o mês atual; o resto fica sem registro', () => {
    const history = habit('2026-02-10T12:00:00Z', { '2026-02': 5, '2026-04': 2 })

    expect(countsOf(history, '2026')).toEqual([null, 5, 0, 2, ...Array<null>(8).fill(null)])
    expect(summarize(history, '2026')).toMatchObject({ createdOn: '2026-02-10', inYear: 7, total: 7 })
  })

  it('separa o ano do total', () => {
    const history = habit('2025-11-01T12:00:00Z', { '2025-11': 4, '2025-12': 6, '2026-01': 3 })

    expect(summarize(history, '2025')).toMatchObject({ inYear: 10, total: 13 })
    expect(summarize(history, '2026')).toMatchObject({ inYear: 3, total: 13 })
  })

  it('dias marcados de antes da criação também contam, e a história começa neles', () => {
    const history = habit('2026-03-03T12:00:00Z', { '2025-12': 1 })

    expect(countsOf(history, '2025')).toEqual([...Array<null>(11).fill(null), 1])
    expect(countsOf(history, '2026')?.slice(0, 5)).toEqual([0, 0, 0, 0, null])
  })

  it('num hábito arquivado, os meses depois do arquivamento ficam sem registro', () => {
    const archived = { ...habit('2026-01-10T12:00:00Z', { '2026-01': 3 }), archivedAt: '2026-02-15T12:00:00Z' }

    expect(countsOf(archived, '2026')?.slice(0, 5)).toEqual([3, 0, null, null, null])
    expect(summarize(archived, '2026')).toMatchObject({ archivedOn: '2026-02-15', inYear: 3 })
    expect(summarize(habit('2026-01-10T12:00:00Z'), '2026')).toMatchObject({ archivedOn: null })
  })

  it('não existe resumo de um ano antes do começo', () => {
    expect(summarize(habit('2026-01-01T12:00:00Z'), '2025')).toBeNull()
  })
})

describe('As justificativas no ano', () => {
  const history = habit('2025-06-01T12:00:00Z', { '2026-02': 3 })
  const excuse = (from: string, to: string, swapped: string[] = [], habitId = GYM.id): HabitExcuse => ({
    id: `e-${from}`,
    habitId,
    reason: 'Treino suspenso',
    from,
    to,
    swaps: swapped.map((date) => ({ date, activity: 'Corrida', otherHabitId: null })),
  })
  const signs = (year: string, excuses: HabitExcuse[], of = history) =>
    summarize(of, year, excuses)!.months.map(({ excused, swapped }) => [excused, swapped])

  it('cada mês, e cada ano, fica com os dias dele', () => {
    const excuses = [excuse('2025-12-30', '2026-01-05', ['2025-12-31', '2026-01-02', '2026-01-03'])]

    expect(signs('2025', excuses)[11]).toEqual([2, 1])
    expect(signs('2026', excuses).slice(0, 2)).toEqual([
      [5, 2],
      [0, 0],
    ])
    expect(summarize(history, '2025', excuses)).toMatchObject({ excused: 2, swapped: 1 })
    expect(summarize(history, '2026', excuses)).toMatchObject({ excused: 5, swapped: 2, inYear: 3 })
  })

  it('dia feito dentro da justificativa é só feito, e a troca dele também some', () => {
    // Feito de 1 a 3 de fevereiro.
    expect(signs('2026', [excuse('2026-02-02', '2026-02-05', ['2026-02-03', '2026-02-04'])])[1]).toEqual([2, 1])
  })

  it('conta o mês de hoje inteiro, como o painel, e nada dos meses que não chegaram', () => {
    expect(signs('2026', [excuse('2026-04-29', '2026-05-10')]).slice(3, 5)).toEqual([
      [2, 0],
      [0, 0],
    ])
  })

  it('a justificativa de outro hábito não entra', () => {
    expect(summarize(history, '2026', [excuse('2026-01-05', '2026-01-06', [], 'outro')])).toMatchObject({ excused: 0 })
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
