import type { HabitCheck } from './habit-check.entity.js';
import type { Habit, HabitColor, HabitIcon } from './habit.entity.js';

export interface HabitResponse {
  id: string;
  name: string;
  weeklyGoal: number;
  color: HabitColor;
  icon: HabitIcon | null;
}

export interface HabitCheckResponse {
  habitId: string;
  date: string;
}

export interface MonthCount {
  /** `AAAA-MM` */
  month: string;
  /** Dias em que o hábito foi feito no mês. */
  count: number;
}

export interface HabitHistoryResponse extends HabitResponse {
  createdAt: string;
  /** Só os meses com alguma marca, do mais antigo ao mais novo. */
  months: MonthCount[];
}

export function toHabitResponse(habit: Habit): HabitResponse {
  return {
    id: habit.id,
    name: habit.name,
    weeklyGoal: habit.weeklyGoal,
    color: habit.color,
    icon: habit.icon,
  };
}

export function toHabitCheckResponse(check: HabitCheck): HabitCheckResponse {
  return { habitId: check.habitId, date: check.date };
}
