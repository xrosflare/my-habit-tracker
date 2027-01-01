import { describe, expect, it } from 'vitest'
import type { HabitExcuse } from '../api/types'
import { addDays } from '../lib/calendar'
import { GYM } from '../test/habits'
import { describeStreak, streakOf } from './streak'

// Quarta-feira, na semana de 27 de dezembro a 2 de janeiro.
const TODAY = '2026-12-30'
const THIS_WEEK = '2026-12-27'

/** O domingo de tantas semanas atrás. */
const week = (ago: number) => addDays(THIS_WEEK, -7 * ago)
/** As `count` primeiras vezes da semana. */
const done = (ago: number, count: number) => Array.from({ length: count }, (_, index) => addDays(week(ago), index))
const excused = (from: string, to: string, habitId = GYM.id): HabitExcuse => ({
  id: `e-${from}`,
  habitId,
  reason: 'Treino suspenso',
  from,
  to,
  swaps: [],
})
/** A semana inteira justificada. */
const off = (ago: number) => excused(week(ago), addDays(week(ago), 6))

// Academia: 3 vezes por semana.
const streak = (days: string[], excuses: HabitExcuse[] = [], today = TODAY) => streakOf(GYM, days, excuses, today)

describe('streakOf', () => {
  it('sem nenhuma marca, não há sequência', () => {
    expect(streak([])).toEqual({ current: 0, best: 0 })
  })

  it('soma as semanas seguidas com a meta batida, também na virada do ano', () => {
    expect(streak([...done(3, 3), ...done(2, 4), ...done(1, 7)])).toEqual({ current: 3, best: 3 })
    expect(streak([...done(1, 3), ...done(0, 3)], [], '2027-01-02')).toEqual({ current: 2, best: 2 })
    expect(streak([...done(1, 3), ...done(0, 3)], [], '2027-01-05')).toEqual({ current: 2, best: 2 })
  })

  it('a semana de hoje só entra quando a meta é batida; antes disso, não quebra', () => {
    const before = [...done(2, 3), ...done(1, 3)]
    expect(streak([...before, ...done(0, 2)])).toEqual({ current: 2, best: 2 })
    expect(streak([...before, ...done(0, 3)])).toEqual({ current: 3, best: 3 })
  })

  it('uma semana abaixo da meta recomeça a conta, e o recorde fica', () => {
    const days = [...done(6, 3), ...done(5, 3), ...done(4, 3), ...done(3, 2), ...done(1, 3)]
    expect(streak(days)).toEqual({ current: 1, best: 3 })
    // Terminada a semana de hoje sem nada, quebra também.
    expect(streak(days, [], '2027-01-03')).toEqual({ current: 0, best: 3 })
  })

  it('semana mantida por justificativa não quebra nem soma', () => {
    const days = [...done(5, 3), ...done(4, 3), ...done(1, 3)]
    expect(streak(days, [off(3), off(2)])).toEqual({ current: 3, best: 3 })
    // Duas feitas e uma justificada: mantida.
    const partial = [...done(3, 3), ...done(2, 2), ...done(1, 3)]
    expect(streak(partial, [excused(addDays(week(2), 6), addDays(week(2), 6))])).toEqual({ current: 2, best: 2 })
  })

  it('justificativa que não completa a meta não segura a sequência', () => {
    const days = [...done(3, 3), ...done(2, 1), ...done(1, 3)]
    expect(streak(days, [excused(addDays(week(2), 6), addDays(week(2), 6))])).toEqual({ current: 1, best: 1 })
  })

  it('dia feito dentro da justificativa não conta duas vezes', () => {
    // Uma vez feita num dia que também está justificado, e mais nada.
    const days = [...done(3, 3), week(2), ...done(1, 3)]
    expect(streak(days, [excused(week(2), addDays(week(2), 1))])).toEqual({ current: 1, best: 1 })
  })

  it('a justificativa de outro hábito não vale', () => {
    const days = [...done(3, 3), ...done(1, 3)]
    expect(streak(days, [{ ...off(2), habitId: 'outro' }])).toEqual({ current: 1, best: 1 })
  })

  it('cada semana é medida pela meta que valia nela', () => {
    const habit = { ...GYM, weeklyGoal: 5, pastGoals: [{ to: addDays(week(1), -1), weeklyGoal: 2 }] }
    const days = [...done(3, 2), ...done(2, 2), ...done(1, 5)]
    expect(streakOf(habit, days, [], TODAY)).toEqual({ current: 3, best: 3 })
    expect(streakOf({ ...habit, pastGoals: [] }, days, [], TODAY)).toEqual({ current: 1, best: 1 })
  })

  it('a ordem dos dias não importa', () => {
    expect(streak([...done(1, 3), ...done(2, 3)].reverse())).toEqual({ current: 2, best: 2 })
  })
})

describe('describeStreak', () => {
  it.each([
    [0, 0, null],
    [1, 1, '1 semana na meta'],
    [6, 6, '6 semanas seguidas na meta'],
    // Com o espaço fixo antes do número.
    [6, 9, '6 semanas seguidas na meta, recorde:\u00a09'],
    [0, 1, 'Recorde: 1 semana na meta'],
    [0, 9, 'Recorde: 9 semanas seguidas na meta'],
  ])('com %i agora e %i de recorde', (current, best, text) => {
    expect(describeStreak({ current, best })).toBe(text)
  })
})
