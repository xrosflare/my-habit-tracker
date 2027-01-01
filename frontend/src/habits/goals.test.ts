import { describe, expect, it } from 'vitest'
import { GYM } from '../test/habits'
import { goalOn, lastWeekEnd, withGoal } from './goals'

const OLD = { to: '2026-10-31', weeklyGoal: 1 }
const RECENT = { to: '2026-12-19', weeklyGoal: 2 }
const habit = { ...GYM, pastGoals: [OLD, RECENT] }

describe('goalOn', () => {
  it.each([
    ['2025-01-01', 1],
    ['2026-10-31', 1],
    ['2026-11-01', 2],
    ['2026-12-19', 2],
    ['2026-12-20', 3],
    ['2027-01-01', 3],
  ])('em %s, a meta é %i', (day, goal) => {
    expect(goalOn(habit, day)).toBe(goal)
  })

  it('sem metas antigas, a de agora vale desde sempre', () => {
    expect(goalOn(GYM, '2020-01-01')).toBe(3)
  })
})

describe('lastWeekEnd', () => {
  it('é o sábado anterior, também no domingo, no sábado e na virada do ano', () => {
    expect(['2026-12-20', '2026-12-26', '2026-12-27', '2027-01-02', '2027-01-03'].map(lastWeekEnd)).toEqual([
      '2026-12-19',
      '2026-12-19',
      '2026-12-26',
      '2026-12-26',
      '2027-01-02',
    ])
  })
})

describe('withGoal', () => {
  const TODAY = '2026-12-30'
  const CREATED = '2026-03-03'

  it('a meta nova vale desta semana em diante', () => {
    const changed = withGoal(habit, 5, TODAY, CREATED)

    expect(changed.pastGoals).toEqual([OLD, RECENT, { to: '2026-12-26', weeklyGoal: 3 }])
    expect(['2026-12-26', '2026-12-27'].map((day) => goalOn(changed, day))).toEqual([3, 5])
  })

  it('mudar de novo na mesma semana não guarda a do meio', () => {
    const changed = withGoal(withGoal(GYM, 5, TODAY, CREATED), 7, TODAY, CREATED)

    expect(changed).toMatchObject({ weeklyGoal: 7, pastGoals: [{ to: '2026-12-26', weeklyGoal: 3 }] })
  })

  it('a mesma meta não muda nada', () => {
    expect(withGoal(habit, 3, TODAY, CREATED)).toEqual(habit)
  })

  it('num hábito desta semana, é uma correção: vale para todos os dias', () => {
    expect(withGoal(GYM, 5, TODAY, '2026-12-27').pastGoals).toEqual([])
    expect(withGoal(GYM, 5, TODAY, '2026-12-26').pastGoals).toHaveLength(1)
  })
})
