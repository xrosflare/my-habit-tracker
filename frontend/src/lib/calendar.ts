/**
 * Datas do calendário como texto: dia `AAAA-MM-DD` e mês `AAAA-MM`. Texto
 * compara e ordena sozinho e não muda com o fuso. As contas usam UTC, onde todo
 * dia tem 24 horas; só `toDay` e `dayOfInstant` usam o relógio da pessoa.
 */
const DAY_MS = 86_400_000

const pad = (value: number, size = 2) => String(value).padStart(size, '0')
const time = (day: string) => Date.parse(`${day}T00:00:00Z`)

/** O dia no relógio da pessoa. */
export function toDay(date: Date): string {
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** O dia, no relógio da pessoa, de um instante da API (`2026-03-03T01:30:00.000Z`). */
export function dayOfInstant(instant: string): string {
  return toDay(new Date(instant))
}

export function addDays(day: string, amount: number): string {
  return new Date(time(day) + amount * DAY_MS).toISOString().slice(0, 10)
}

/** 0 = domingo … 6 = sábado. */
export function weekdayOf(day: string): number {
  return new Date(time(day)).getUTCDay()
}

export interface DayRange {
  from: string
  to: string
}

/** A semana do dia, de domingo a sábado. */
export function weekOf(day: string): DayRange {
  const from = addDays(day, -weekdayOf(day))
  return { from, to: addDays(from, 6) }
}

export function daysIn({ from, to }: DayRange): string[] {
  const days: string[] = []
  for (let day = from; day <= to; day = addDays(day, 1)) days.push(day)
  return days
}

export function monthOf(day: string): string {
  return day.slice(0, 7)
}

export function addMonths(month: string, amount: number): string {
  const [year, number] = month.split('-').map(Number)
  const index = year * 12 + (number - 1) + amount
  return `${pad(Math.floor(index / 12), 4)}-${pad((index % 12) + 1)}`
}

/** Do primeiro ao último dia do mês. */
export function monthRange(month: string): DayRange {
  return { from: `${month}-01`, to: addDays(`${addMonths(month, 1)}-01`, -1) }
}

/** Primeiro mês que o calendário mostra. */
export const FIRST_MONTH = '2000-01'

/** O mês escrito na URL (`?mes=2026-12`), ou `null` se não for um mês válido. */
export function parseMonth(text: string | null): string | null {
  return text && /^20\d{2}-(0[1-9]|1[0-2])$/.test(text) ? text : null
}

/** O ano escrito na URL (`?ano=2026`), ou `null` se não for um ano válido. */
export function parseYear(text: string | null): string | null {
  return text && /^20\d{2}$/.test(text) ? text : null
}

export function yearOf(day: string): string {
  return day.slice(0, 4)
}

export function addYears(year: string, amount: number): string {
  return pad(Number(year) + amount, 4)
}

/** Os doze meses do ano, de janeiro a dezembro. */
export function monthsOf(year: string): string[] {
  return Array.from({ length: 12 }, (_, index) => `${year}-${pad(index + 1)}`)
}

const formatter = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', ...options })

const monthName = formatter({ month: 'long' })
const monthShortName = formatter({ month: 'short' })
const weekdayName = formatter({ weekday: 'long' })
const dayAndMonth = formatter({ day: 'numeric', month: 'long' })
const fullDay = formatter({ day: 'numeric', month: 'long', year: 'numeric' })

/** "dezembro" */
export const formatMonth = (month: string) => monthName.format(time(`${month}-01`))
/** "dez", sem o ponto da abreviação */
export const formatMonthShort = (month: string) => monthShortName.format(time(`${month}-01`)).replace('.', '')
/** "quarta-feira" */
export const formatWeekday = (day: string) => weekdayName.format(time(day))
/** "9 de dezembro" */
export const formatDay = (day: string) => dayAndMonth.format(time(day))

/** "9 de dezembro de 2026" */
export const formatFullDay = (day: string) => fullDay.format(time(day))

/** "20 a 26 de dezembro" ou "27 de dezembro a 2 de janeiro". */
export function formatRange({ from, to }: DayRange): string {
  const start = monthOf(from) === monthOf(to) ? String(Number(from.slice(8))) : formatDay(from)
  return `${start} a ${formatDay(to)}`
}
