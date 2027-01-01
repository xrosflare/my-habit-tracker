import type { HabitExcuse } from '../api/types'
import { daysIn, formatDay, formatRange, weekOf, type DayRange } from '../lib/calendar'
import type { GoalOn } from './goals'

type DayTest = (day: string) => boolean

/**
 * Quantas vezes da meta os dias justificados cobrem. A conta é por semana, e só até
 * completar a meta dela: sete dias parados num hábito de uma vez por semana cobrem
 * uma vez, não sete. Num mês, a semana da ponta entra só com os dias dele.
 */
export function coveredTimes(goalOn: GoalOn, range: DayRange, isDone: DayTest, isExcused: DayTest): number {
  const weeks = new Map<string, { done: number; excused: number }>()
  for (const day of daysIn(range)) {
    const { from } = weekOf(day)
    const week = weeks.get(from) ?? { done: 0, excused: 0 }
    if (isDone(day)) week.done += 1
    else if (isExcused(day)) week.excused += 1
    weeks.set(from, week)
  }
  return [...weeks].reduce(
    (total, [from, { done, excused }]) => total + Math.min(excused, Math.max(0, goalOn(from) - done)),
    0,
  )
}

/** "30 de dezembro" ou "30 de dezembro a 5 de janeiro". */
export const formatPeriod = ({ from, to }: DayRange) => (from === to ? formatDay(from) : formatRange({ from, to }))

/** "2 dias justificados, 1 troca". As trocas são dias justificados também. */
export function describeExcused(excused: number, swapped: number): string {
  const days = `${excused} ${excused === 1 ? 'dia justificado' : 'dias justificados'}`
  return swapped === 0 ? days : `${days}, ${swapped} ${swapped === 1 ? 'troca' : 'trocas'}`
}

export const excuseOf = (excuses: HabitExcuse[], habitId: string, day: string) =>
  excuses.find((excuse) => excuse.habitId === habitId && excuse.from <= day && day <= excuse.to) ?? null
