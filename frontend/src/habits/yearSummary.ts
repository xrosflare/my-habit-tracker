import type { HabitHistory } from '../api/types'
import { dayOfInstant, monthOf, monthsOf, yearOf } from '../lib/calendar'

export interface MonthSummary {
  month: string
  /** `null`: o mês ainda não chegou, ou é de antes de o hábito começar ou de depois de arquivado. */
  count: number | null
}

export interface YearSummary {
  /** Dia em que o hábito foi cadastrado. */
  createdOn: string
  /** Dia em que foi arquivado; `null` se está ativo. */
  archivedOn: string | null
  months: MonthSummary[]
  inYear: number
  /** Desde a primeira marca, em todos os anos. */
  total: number
}

/** O primeiro mês da história: o do cadastro ou, se a pessoa marcou dias de antes, o da primeira marca. */
export function firstMonth(habit: HabitHistory): string {
  const created = dayOfInstant(habit.createdAt)
  const [first = created] = habit.days
  return monthOf(first < created ? first : created)
}

/** O último mês da história: o atual ou, num hábito arquivado, o do arquivamento. */
function lastMonth(habit: HabitHistory, today: string): string {
  if (!habit.archivedAt) return monthOf(today)
  const archived = dayOfInstant(habit.archivedAt)
  const last = habit.days.at(-1) ?? archived
  return monthOf(last > archived ? last : archived)
}

/** O ano em que a história mais antiga começa: antes dele não há o que mostrar. */
export function firstYear(habits: HabitHistory[], currentYear: string): string {
  return habits.map((habit) => yearOf(firstMonth(habit))).reduce((a, b) => (b < a ? b : a), currentYear)
}

/** O resumo do hábito no ano, ou `null` se ele ainda não tinha começado. */
export function summarizeYear(habit: HabitHistory, year: string, today: string): YearSummary | null {
  const start = firstMonth(habit)
  if (year < yearOf(start)) return null

  const countIn = (prefix: string) => habit.days.filter((day) => day.startsWith(prefix)).length
  const end = lastMonth(habit, today)
  const tracked = (month: string) => month >= start && month <= end
  return {
    createdOn: dayOfInstant(habit.createdAt),
    archivedOn: habit.archivedAt && dayOfInstant(habit.archivedAt),
    months: monthsOf(year).map((month) => ({ month, count: tracked(month) ? countIn(month) : null })),
    inYear: countIn(year),
    total: habit.days.length,
  }
}
