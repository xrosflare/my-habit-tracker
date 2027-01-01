import { daysIn, monthOf, monthRange } from '../lib/calendar'
import type { GoalOn } from './goals'

/** Como o hábito vai no mês de hoje. */
export interface MonthProgress {
  today: string
  /** De quando o mês conta: o dia 1 ou, no primeiro mês do hábito, o dia em que ele começou. */
  from: string
  /** Vezes feitas no mês. */
  count: number
  doneToday: boolean
  /** Hoje está justificado e não foi feito. */
  excusedToday: boolean
  /** Hoje está justificado, e outra atividade ficou no lugar. */
  swappedToday: boolean
  /** Dias justificados de hoje até o fim do mês: neles não dá para fazer. */
  daysOff: number
  /** A meta de cada dia do mês, com esta desta semana em diante: as semanas antigas ficam com a delas. */
  goalWith: (weeklyGoal: number) => GoalOn
  /** Quantas vezes do mês as justificativas cobrem, com esta meta desta semana em diante. */
  covered: (weeklyGoal: number) => number
}

/** Faixas da meta do mês: até 30%, até 60%, até 90%, até bater e batida. */
export type Tier = 'start' | 'steady' | 'push' | 'close' | 'done'

export interface MonthGoal {
  /** Vezes que a meta da semana dá no mês. */
  target: number
  /** Vezes que as justificativas cobrem, no máximo as que faltam para a meta. */
  covered: number
  /** Quanto da meta foi feito ou coberto, sem arredondar para cima: 100 só com ela completa. Passa de 100. */
  percent: number
  tier: Tier
  /** Quantas vezes ainda cabem no mês, uma por dia não justificado, contando hoje se falta fazer. */
  daysLeft: number
}

function tierOf(percent: number): Tier {
  if (percent < 30) return 'start'
  if (percent < 60) return 'steady'
  if (percent < 90) return 'push'
  return percent < 100 ? 'close' : 'done'
}

/**
 * A meta da semana levada ao mês: 5 vezes por semana dão de 20 (fevereiro) a 22
 * (meses de 31 dias). No primeiro mês do hábito, conta só do começo dele em diante,
 * mas nunca fica abaixo da meta da semana, enquanto ela couber nos dias que há: quem
 * começa no dia 28 com 3 por semana tem de fazer 3, e não a proporção de 4 dias, 2.
 * Se a meta mudou no meio do mês, cada dia entra com a da semana dele.
 */
export function monthGoal(weeklyGoal: number, progress: MonthProgress): MonthGoal {
  const { today, from, count, doneToday, daysOff } = progress
  const { to } = monthRange(monthOf(today))
  const goalOn = progress.goalWith(weeklyGoal)
  const goals = daysIn({ from, to }).map((day) => goalOn(day))
  const proportion = Math.round(goals.reduce((total, goal) => total + goal, 0) / 7)
  const target = Math.max(Math.min(...goals, goals.length), proportion)
  const covered = Math.min(progress.covered(weeklyGoal), Math.max(0, target - count))
  const percent = Math.floor(((count + covered) * 100) / target)
  return {
    target,
    covered,
    percent,
    tier: tierOf(percent),
    daysLeft: daysIn({ from: today, to }).length - (doneToday ? 1 : 0) - daysOff,
  }
}
