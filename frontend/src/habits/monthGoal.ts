import { daysIn, monthOf, monthRange } from '../lib/calendar'

/** Como o hábito vai no mês de hoje. */
export interface MonthProgress {
  today: string
  /** De quando o mês conta: o dia 1 ou, no primeiro mês do hábito, o dia em que ele começou. */
  from: string
  /** Vezes feitas no mês. */
  count: number
  doneToday: boolean
}

/** Faixas da meta do mês: até 30%, até 60%, até 90%, até bater e batida. */
export type Tier = 'start' | 'steady' | 'push' | 'close' | 'done'

export interface MonthGoal {
  /** Vezes que a meta da semana dá no mês. */
  target: number
  /** Quanto da meta foi feito, sem arredondar para cima: 100 só com ela batida. Passa de 100. */
  percent: number
  tier: Tier
  /** Quantas vezes ainda cabem no mês, uma por dia, contando hoje se falta fazer. */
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
export function monthGoal(weeklyGoal: number, { today, from, count, doneToday }: MonthProgress): MonthGoal {
  const { to } = monthRange(monthOf(today))
  const days = daysIn({ from, to }).length
  const target = Math.max(Math.min(weeklyGoal, days), Math.round((weeklyGoal * days) / 7))
  const percent = Math.floor((count * 100) / target)
  return {
    target,
    percent,
    tier: tierOf(percent),
    daysLeft: daysIn({ from: today, to }).length - (doneToday ? 1 : 0),
  }
}
