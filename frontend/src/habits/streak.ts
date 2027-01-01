import type { Habit, HabitExcuse } from '../api/types'
import { addDays, daysIn, weekOf } from '../lib/calendar'
import { excuseOf } from './excuses'
import { goalOn } from './goals'

/** Semanas seguidas com a meta batida. */
export interface Streak {
  /** Até agora. A semana de hoje entra quando a meta dela é batida; antes disso, não quebra nada. */
  current: number
  /** A maior de todas, com a de agora. */
  best: number
}

/**
 * A sequência de um hábito, com os dias feitos dele. Cada semana é medida pela meta que
 * valia nela: batida soma 1; mantida com a ajuda de justificativas não soma nem quebra;
 * sem uma coisa nem outra, a conta recomeça.
 */
export function streakOf(habit: Habit, days: string[], excuses: HabitExcuse[], today: string): Streak {
  const done = new Set(days)
  // Antes da primeira marca não há sequência para somar nem para quebrar.
  const first = days.reduce((a, b) => (b < a ? b : a), today)
  const thisWeek = weekOf(today)
  let current = 0
  let best = 0
  for (let week = weekOf(first); week.from <= thisWeek.from; week = weekOf(addDays(week.to, 1))) {
    const goal = goalOn(habit, week.from)
    const weekDays = daysIn(week)
    const count = weekDays.filter((day) => done.has(day)).length
    if (count >= goal) {
      current += 1
      best = Math.max(best, current)
      continue
    }
    const excused = weekDays.filter((day) => !done.has(day) && excuseOf(excuses, habit.id, day)).length
    if (count + excused < goal && week.from < thisWeek.from) current = 0
  }
  return { current, best }
}

/** "semanas seguidas na meta", para depois do número. */
export const weeksInRow = (count: number) => (count === 1 ? 'semana na meta' : 'semanas seguidas na meta')

/** ", recorde: 9", se já houve uma maior. O espaço fixo não deixa o número sozinho na outra linha. */
export const recordAfter = ({ current, best }: Streak) => (best > current ? `, recorde:\u00a0${best}` : '')

/** "6 semanas seguidas na meta, recorde: 9". `null` se a meta nunca foi batida. */
export function describeStreak(streak: Streak): string | null {
  const { current, best } = streak
  if (best === 0) return null
  if (current === 0) return `Recorde: ${best} ${weeksInRow(best)}`
  return `${current} ${weeksInRow(current)}${recordAfter(streak)}`
}
