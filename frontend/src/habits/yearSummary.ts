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

const sum = (months: { count: number }[]) => months.reduce((total, { count }) => total + count, 0)

/** O primeiro mês da história: o do cadastro ou, se a pessoa marcou dias de antes, o da primeira marca. */
export function firstMonth(habit: HabitHistory): string {
  const created = monthOf(dayOfInstant(habit.createdAt))
  return habit.months.reduce((first, { month }) => (month < first ? month : first), created)
}

/** O último mês da história: o atual ou, num hábito arquivado, o do arquivamento. */
function lastMonth(habit: HabitHistory, today: string): string {
  if (!habit.archivedAt) return monthOf(today)
  const archived = monthOf(dayOfInstant(habit.archivedAt))
  return habit.months.reduce((last, { month }) => (month > last ? month : last), archived)
}

/** O ano em que a história mais antiga começa: antes dele não há o que mostrar. */
export function firstYear(habits: HabitHistory[], currentYear: string): string {
  return habits.map((habit) => yearOf(firstMonth(habit))).reduce((a, b) => (b < a ? b : a), currentYear)
}

/** O resumo do hábito no ano, ou `null` se ele ainda não tinha começado. */
export function summarizeYear(habit: HabitHistory, year: string, today: string): YearSummary | null {
  const start = firstMonth(habit)
  if (year < yearOf(start)) return null

  const counts = new Map(habit.months.map(({ month, count }) => [month, count]))
  const end = lastMonth(habit, today)
  const tracked = (month: string) => month >= start && month <= end
  return {
    createdOn: dayOfInstant(habit.createdAt),
    archivedOn: habit.archivedAt && dayOfInstant(habit.archivedAt),
    months: monthsOf(year).map((month) => ({ month, count: tracked(month) ? (counts.get(month) ?? 0) : null })),
    inYear: sum(habit.months.filter(({ month }) => yearOf(month) === year)),
    total: sum(habit.months),
  }
}
