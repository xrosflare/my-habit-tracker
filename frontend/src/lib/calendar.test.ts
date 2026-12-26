import { describe, expect, it } from 'vitest'
import {
  addDays,
  addMonths,
  addYears,
  dayOfInstant,
  daysIn,
  formatDay,
  formatFullDay,
  formatMonth,
  formatMonthShort,
  formatRange,
  formatWeekday,
  monthRange,
  monthsOf,
  parseMonth,
  parseYear,
  toDay,
  weekOf,
} from './calendar'

describe('calendar', () => {
  it('toDay usa o relógio da pessoa, mesmo perto da meia-noite', () => {
    expect(toDay(new Date(2026, 11, 26, 0, 0, 1))).toBe('2026-12-26')
    expect(toDay(new Date(2026, 11, 26, 23, 59, 59))).toBe('2026-12-26')
  })

  it('soma dias atravessando mês, ano e 29 de fevereiro', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01')
  })

  it('a semana vai de domingo a sábado', () => {
    const week = { from: '2026-12-20', to: '2026-12-26' }

    expect(weekOf('2026-12-20')).toEqual(week)
    expect(weekOf('2026-12-23')).toEqual(week)
    expect(weekOf('2026-12-26')).toEqual(week)
    expect(daysIn(week)).toHaveLength(7)
  })

  it('soma meses atravessando o ano', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2026-01', -1)).toBe('2025-12')
    expect(addMonths('2026-06', 0)).toBe('2026-06')
  })

  it('sabe o último dia de cada mês', () => {
    expect(monthRange('2026-12')).toEqual({ from: '2026-12-01', to: '2026-12-31' })
    expect(monthRange('2026-02').to).toBe('2026-02-28')
    expect(monthRange('2028-02').to).toBe('2028-02-29')
  })

  it('parseMonth só aceita um mês de verdade', () => {
    expect(parseMonth('2026-12')).toBe('2026-12')
    for (const text of [null, '', '2026-13', '2026-00', '2026-1', '1999-12', '2026-12-01', '<script>']) {
      expect(parseMonth(text)).toBeNull()
    }
  })

  it('o dia de um instante da API é o do relógio da pessoa', () => {
    const lateNight = new Date(2026, 2, 3, 23, 30)

    expect(dayOfInstant(lateNight.toISOString())).toBe('2026-03-03')
  })

  it('soma anos e lista os doze meses', () => {
    expect(addYears('2026', -1)).toBe('2025')
    expect(monthsOf('2026')).toHaveLength(12)
    expect(monthsOf('2026').at(0)).toBe('2026-01')
    expect(monthsOf('2026').at(-1)).toBe('2026-12')
  })

  it('parseYear só aceita um ano de 2000 em diante', () => {
    expect(parseYear('2026')).toBe('2026')
    for (const text of [null, '', '1999', '26', '20260', 'abcd']) expect(parseYear(text)).toBeNull()
  })

  it('escreve datas em português', () => {
    expect(formatFullDay('2026-03-03')).toBe('3 de março de 2026')
    expect(monthsOf('2026').map(formatMonthShort).join(' ')).toBe('jan fev mar abr mai jun jul ago set out nov dez')
    expect(formatMonth('2026-03')).toBe('março')
    expect(formatWeekday('2026-12-09')).toBe('quarta-feira')
    expect(formatDay('2026-12-09')).toBe('9 de dezembro')
    expect(formatRange({ from: '2026-12-20', to: '2026-12-26' })).toBe('20 a 26 de dezembro')
    expect(formatRange({ from: '2026-12-27', to: '2027-01-02' })).toBe('27 de dezembro a 2 de janeiro')
  })
})
