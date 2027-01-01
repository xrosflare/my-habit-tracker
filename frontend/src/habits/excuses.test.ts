import { describe, expect, it } from 'vitest'
import type { HabitExcuse } from '../api/types'
import { daysIn, type DayRange } from '../lib/calendar'
import { coveredTimes, describeExcused, excuseOf, formatPeriod } from './excuses'

const DECEMBER = { from: '2026-12-01', to: '2026-12-31' }
const JANUARY = { from: '2027-01-01', to: '2027-01-31' }
/** Domingo a sábado, na virada do ano. */
const LAST_WEEK = { from: '2026-12-27', to: '2027-01-02' }
/** O treino suspenso do Ano-Novo. */
const SUSPENDED = { from: '2026-12-30', to: '2027-01-05' }

const within = (...ranges: DayRange[]) => {
  const days = new Set(ranges.flatMap(daysIn))
  return (day: string) => days.has(day)
}
const on = (...days: string[]) => (day: string) => days.includes(day)
const never = () => false
/** A mesma meta em todas as semanas. */
const goal = (weeklyGoal: number) => () => weeklyGoal

describe('coveredTimes', () => {
  it('na semana, cobre as vezes que faltaram para a meta, e nada além delas', () => {
    const done = on('2026-12-27', '2026-12-29')
    // Quatro dias justificados na semana, mas só faltavam três vezes.
    expect(coveredTimes(goal(5), LAST_WEEK, done, within(SUSPENDED))).toBe(3)
    expect(coveredTimes(goal(7), LAST_WEEK, done, within(SUSPENDED))).toBe(4)
    expect(coveredTimes(goal(2), LAST_WEEK, done, within(SUSPENDED))).toBe(0)
  })

  it('no mês, cada mês fica com os dias dele', () => {
    const done = on('2026-12-27', '2026-12-29')
    expect(coveredTimes(goal(5), DECEMBER, done, within(SUSPENDED))).toBe(2)
    expect(coveredTimes(goal(5), JANUARY, done, within(SUSPENDED))).toBe(5)
  })

  it('uma semana parada num hábito de uma vez por semana cobre uma vez, não sete', () => {
    const week = { from: '2026-12-06', to: '2026-12-12' }
    expect(coveredTimes(goal(1), DECEMBER, never, within(week))).toBe(1)
  })

  it('uma semana não paga a falta de outra', () => {
    // A primeira semana inteira parada; na segunda, nada feito e nada justificado.
    const done = on('2026-12-13')
    expect(coveredTimes(goal(3), DECEMBER, done, within({ from: '2026-12-06', to: '2026-12-12' }))).toBe(3)
  })

  it('dia feito é só feito, mesmo dentro da justificativa', () => {
    const week = { from: '2026-12-06', to: '2026-12-12' }
    expect(coveredTimes(goal(7), week, on('2026-12-08'), within(week))).toBe(6)
  })

  it('cada semana cobre até a meta que ela tinha', () => {
    const stopped = within({ from: '2026-12-06', to: '2026-12-19' })
    const changed = (day: string) => (day < '2026-12-13' ? 2 : 5)
    expect(coveredTimes(changed, DECEMBER, never, stopped)).toBe(7)
  })

  it('sem justificativa, não cobre nada', () => {
    expect(coveredTimes(goal(5), DECEMBER, never, never)).toBe(0)
  })
})

describe('describeExcused', () => {
  it.each([
    [1, 0, '1 dia justificado'],
    [2, 1, '2 dias justificados, 1 troca'],
    [9, 3, '9 dias justificados, 3 trocas'],
  ])('com %i e %i, diz "%s"', (excused, swapped, text) => {
    expect(describeExcused(excused, swapped)).toBe(text)
  })
})

describe('formatPeriod', () => {
  it('diz um dia só, ou de um dia ao outro', () => {
    expect(formatPeriod({ from: '2026-12-30', to: '2026-12-30' })).toBe('30 de dezembro')
    expect(formatPeriod({ from: '2026-12-28', to: '2026-12-30' })).toBe('28 a 30 de dezembro')
    expect(formatPeriod(SUSPENDED)).toBe('30 de dezembro a 5 de janeiro')
  })
})

describe('excuseOf', () => {
  const excuse: HabitExcuse = { id: 'e-1', habitId: 'h-1', reason: 'Treino suspenso', swaps: [], ...SUSPENDED }

  it('acha a do dia, com as duas pontas, só naquele hábito', () => {
    expect(excuseOf([excuse], 'h-1', '2026-12-30')).toBe(excuse)
    expect(excuseOf([excuse], 'h-1', '2027-01-05')).toBe(excuse)
    expect(excuseOf([excuse], 'h-1', '2026-12-29')).toBeNull()
    expect(excuseOf([excuse], 'h-1', '2027-01-06')).toBeNull()
    expect(excuseOf([excuse], 'h-2', '2026-12-30')).toBeNull()
  })
})
