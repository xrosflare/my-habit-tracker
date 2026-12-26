import type { HabitCheck } from './habit-check.entity.js';
import type { Habit, HabitColor } from './habit.entity.js';

export interface HabitResponse {
  id: string;
  name: string;
  weeklyGoal: number;
  color: HabitColor;
}

export interface HabitCheckResponse {
  habitId: string;
  date: string;
}

export function toHabitResponse(habit: Habit): HabitResponse {
  return {
    id: habit.id,
    name: habit.name,
    weeklyGoal: habit.weeklyGoal,
    color: habit.color,
  };
}

export function toHabitCheckResponse(check: HabitCheck): HabitCheckResponse {
  return { habitId: check.habitId, date: check.date };
}
