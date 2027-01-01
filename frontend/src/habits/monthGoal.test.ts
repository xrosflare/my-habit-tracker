import { describe, expect, it } from 'vitest'
import { monthGoal, type MonthProgress } from './monthGoal'

/** Um dia do mês, contando desde o dia 1, a não ser que se diga outro começo. */
const on = (today: string, count = 0, rest: Partial<MonthProgress> = {}): MonthProgress => ({
  today,
  from: `${today.slice(0, 7)}-01`,
  count,
  doneToday: false,
  excusedToday: false,
  swappedToday: false,
  daysOff: 0,
  goalWith: (weeklyGoal) => () => weeklyGoal,
  covered: () => 0,
  ...rest,
})

describe('A meta do mês', () => {
  it.each([
    ['fevereiro', '2026-02-10', 20],
    ['fevereiro bissexto', '2028-02-10', 21],
    ['abril', '2026-04-10', 21],
    ['dezembro', '2026-12-10', 22],
  ])('5 vezes por semana em %s', (_, today, target) => {
    expect(monthGoal(5, on(today)).target).toBe(target)
  })

  it('todos os dias é o mês inteiro', () => {
    expect([7, 1].map((goal) => monthGoal(goal, on('2026-12-10')).target)).toEqual([31, 4])
  })

  it('no primeiro mês, conta só do começo do hábito em diante', () => {
    expect(monthGoal(7, on('2026-12-29', 5, { from: '2026-12-25' }))).toMatchObject({ target: 7, percent: 71 })
  })

  it.each([
    // [vezes por semana, dia em que começou, meta até 31 de dezembro]
    [3, 28, 3],
    [5, 27, 5],
    [6, 26, 6],
    [3, 25, 3],
    [5, 20, 9],
  ])('%i por semana desde o dia %i: não fica abaixo da meta da semana', (weeklyGoal, start, target) => {
    expect(monthGoal(weeklyGoal, on('2026-12-29', 0, { from: `2026-12-${start}` })).target).toBe(target)
  })

  it('com menos dias do que a meta da semana, vale fazer todos eles', () => {
    expect(monthGoal(5, on('2026-12-30', 0, { from: '2026-12-29' })).target).toBe(3)
  })

  it('nunca é zero, nem para quem começa no último dia', () => {
    expect(monthGoal(1, on('2026-12-31', 0, { from: '2026-12-31' })).target).toBe(1)
  })
})

describe('A meta que mudou no meio do mês', () => {
  /** A meta era `old` até sábado, 19 de dezembro. */
  const changed = (old: number, rest: Partial<MonthProgress> = {}) =>
    on('2026-12-26', 0, { goalWith: (weeklyGoal) => (day) => (day <= '2026-12-19' ? old : weeklyGoal), ...rest })

  it('cada dia entra com a da semana dele: nem tudo na antiga, nem tudo na nova', () => {
    // 19 dias com 3 e 12 com 5. Só com 3, seriam 13; só com 5, 22.
    expect(monthGoal(5, changed(3)).target).toBe(17)
    expect(monthGoal(2, changed(3)).target).toBe(12)
  })

  it('no primeiro mês, o mínimo é o da menor meta: baixar a meta não deixa a antiga valendo', () => {
    // De 17 a 31: 3 dias com 7 e 12 com 1.
    expect(monthGoal(1, changed(7, { from: '2026-12-17' })).target).toBe(5)
    expect(monthGoal(1, changed(7, { from: '2026-12-19' })).target).toBe(3)
  })
})

describe('A faixa', () => {
  // 7 vezes por semana, de 22 a 31 de dezembro: meta de 10, cada vez vale 10%.
  it.each([
    [0, 'start'],
    [2, 'start'],
    [3, 'steady'],
    [5, 'steady'],
    [6, 'push'],
    [8, 'push'],
    [9, 'close'],
    [10, 'done'],
    [11, 'done'],
  ])('%i de 10 é "%s"', (count, tier) => {
    expect(monthGoal(7, on('2026-12-28', count, { from: '2026-12-22' })).tier).toBe(tier)
  })

  it('não arredonda para cima: 30 de 31 ainda não é 100%', () => {
    expect(monthGoal(7, on('2026-12-31', 30))).toMatchObject({ percent: 96, tier: 'close' })
  })
})

describe('As justificativas', () => {
  it('cobrem a vez que faltou, sem mudar a meta', () => {
    expect(monthGoal(5, on('2026-12-30', 15, { covered: () => 2 }))).toMatchObject({
      target: 22,
      covered: 2,
      percent: 77,
      tier: 'push',
    })
  })

  it('completam a meta, mas não passam dela', () => {
    expect(monthGoal(5, on('2026-12-30', 20, { covered: () => 5 }))).toMatchObject({
      covered: 2,
      percent: 100,
      tier: 'done',
    })
  })

  it('com a meta já batida, não somam nada', () => {
    expect(monthGoal(5, on('2026-12-30', 23, { covered: () => 5 }))).toMatchObject({ covered: 0, percent: 104 })
  })

  it('valem para a meta marcada na janela, não para a salva', () => {
    const progress = on('2026-12-30', 0, { covered: (weeklyGoal) => weeklyGoal })
    expect([1, 3].map((goal) => monthGoal(goal, progress).covered)).toEqual([1, 3])
  })
})

describe('Os dias que restam', () => {
  it('dia justificado não conta: nele não dá para fazer', () => {
    expect(monthGoal(5, on('2026-12-29', 0, { daysOff: 2 })).daysLeft).toBe(1)
    expect(monthGoal(5, on('2026-12-30', 0, { excusedToday: true, daysOff: 2 })).daysLeft).toBe(0)
  })

  it('hoje conta se ainda falta fazer', () => {
    expect(monthGoal(5, on('2026-12-29')).daysLeft).toBe(3)
    expect(monthGoal(5, on('2026-12-29', 1, { doneToday: true })).daysLeft).toBe(2)
    expect(monthGoal(5, on('2026-12-31', 1, { doneToday: true })).daysLeft).toBe(0)
  })
})
