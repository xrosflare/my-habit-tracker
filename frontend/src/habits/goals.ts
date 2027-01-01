import type { Habit } from '../api/types'
import { addDays, weekOf } from '../lib/calendar'

/** A meta da semana em que está o dia. */
export type GoalOn = (day: string) => number

/** A meta que vale no dia: a de agora ou, numa semana antiga, a que valia nela. */
export const goalOn = ({ weeklyGoal, pastGoals }: Pick<Habit, 'weeklyGoal' | 'pastGoals'>, day: string) =>
  pastGoals.find(({ to }) => day <= to)?.weeklyGoal ?? weeklyGoal

/** O último dia da semana passada: até ele, mudar a meta hoje não muda nada. */
export const lastWeekEnd = (today: string) => addDays(weekOf(today).from, -1)

/**
 * O hábito com uma meta nova, para mostrar o resultado antes de salvar. É a mesma regra
 * da API (`HabitsService.keepGoal`): ela vale desta semana em diante, a não ser que o
 * hábito seja desta semana; aí é uma correção, e vale para todos os dias.
 */
export function withGoal(habit: Habit, weeklyGoal: number, today: string, createdOn: string): Habit {
  const to = lastWeekEnd(today)
  const kept =
    weeklyGoal === habit.weeklyGoal || createdOn > to || habit.pastGoals.some((goal) => goal.to === to)
  const pastGoals = kept ? habit.pastGoals : [...habit.pastGoals, { to, weeklyGoal: habit.weeklyGoal }]
  return { ...habit, weeklyGoal, pastGoals }
}
