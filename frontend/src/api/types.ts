export interface User {
  id: string
  name: string
  username: string
}

export interface AuthOptions {
  /** Usuários que podem ser escolhidos na entrada (vazio se a escolha estiver desligada). */
  devUsers: User[]
}

/** As mesmas de HABIT_COLORS, no backend. O tom de cada uma está em index.css. */
export const HABIT_COLORS = ['blue', 'teal', 'purple', 'pink', 'brown', 'slate'] as const
export type HabitColor = (typeof HABIT_COLORS)[number]

export interface HabitInput {
  name: string
  /** Em quantos dias da semana a pessoa pretende fazer (1 a 7). */
  weeklyGoal: number
  color: HabitColor
}

export interface Habit extends HabitInput {
  id: string
}

/** Um dia (`AAAA-MM-DD`) em que o hábito foi feito. */
export interface HabitCheck {
  habitId: string
  date: string
}
