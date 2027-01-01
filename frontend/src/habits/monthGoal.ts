import { daysIn, monthOf, monthRange } from '../lib/calendar'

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
  /** Quantas vezes do mês as justificativas cobrem, com esta meta por semana. */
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
 */
export function monthGoal(weeklyGoal: number, progress: MonthProgress): MonthGoal {
  const { today, from, count, doneToday, daysOff } = progress
  const { to } = monthRange(monthOf(today))
  const days = daysIn({ from, to }).length
  const target = Math.max(Math.min(weeklyGoal, days), Math.round((weeklyGoal * days) / 7))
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
