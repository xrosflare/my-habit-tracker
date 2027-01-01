import type { HabitCheck } from './habit-check.entity.js';
import type { HabitExcuse } from './habit-excuse.entity.js';
import type { HabitSwap } from './habit-swap.entity.js';
import type { Habit, HabitColor, HabitIcon } from './habit.entity.js';

export interface PastGoalResponse {
  /** O sábado até quando valeu (`AAAA-MM-DD`). */
  to: string;
  weeklyGoal: number;
}

export interface HabitResponse {
  id: string;
  name: string;
  /** A meta desta semana em diante. */
  weeklyGoal: number;
  /** As metas de antes, da mais antiga à mais nova. */
  pastGoals: PastGoalResponse[];
  color: HabitColor;
  icon: HabitIcon | null;
  /** Quando foi arquivado; `null` se está ativo. */
  archivedAt: string | null;
}

export interface HabitCheckResponse {
  habitId: string;
  date: string;
}

export interface HabitSwapResponse {
  date: string;
  activity: string;
  /** O hábito da pessoa que entrou no lugar, se foi um deles. */
  otherHabitId: string | null;
}

export interface HabitExcuseResponse {
  id: string;
  habitId: string;
  /** Primeiro e último dia (`AAAA-MM-DD`), com as pontas. */
  from: string;
  to: string;
  reason: string;
  /** Uma por dia, no máximo, do mais antigo ao mais novo. */
  swaps: HabitSwapResponse[];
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

/** O hábito precisa vir com `pastGoals`. */
export function toHabitResponse(habit: Habit): HabitResponse {
  return {
    id: habit.id,
    name: habit.name,
    weeklyGoal: habit.weeklyGoal,
    pastGoals: habit.pastGoals.map(({ to, weeklyGoal }) => ({
      to,
      weeklyGoal,
    })),
    color: habit.color,
    icon: habit.icon,
    archivedAt: habit.archivedAt?.toISOString() ?? null,
  };
}

export function toHabitCheckResponse(check: HabitCheck): HabitCheckResponse {
  return { habitId: check.habitId, date: check.date };
}

export function toHabitExcuseResponse(
  excuse: HabitExcuse,
  swaps: HabitSwap[],
): HabitExcuseResponse {
  return {
    id: excuse.id,
    habitId: excuse.habitId,
    from: excuse.from,
    to: excuse.to,
    reason: excuse.reason,
    swaps: swaps.map(({ date, activity, otherHabitId }) => ({
      date,
      activity,
      otherHabitId,
    })),
  };
}
