import { formatMonth, monthOf } from '../lib/calendar'

/** Quantas vezes o hábito já tinha sido feito num dia, contando o próprio dia. */
export interface DoneCount {
  /** Desde o dia 1 daquele mês. */
  inMonth: number
  /** Desde a primeira marca, em todos os meses. */
  total: number
}

/**
 * "14ª vez em janeiro, 29ª desde o início". No primeiro mês do hábito os dois
 * números são o mesmo, e só o do mês aparece.
 */
export function describeDone({ inMonth, total }: DoneCount, day: string): string {
  const month = `${inMonth}ª vez em ${formatMonth(monthOf(day))}`
  return total > inMonth ? `${month}, ${total}ª desde o início` : month
}
