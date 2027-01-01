import { describe, expect, it } from 'vitest'
import type { Habit, HabitIcon } from '../api/types'
import { swapName, swapOf, swapOptions } from './swaps'

const habit = (name: string, icon: HabitIcon | null = null): Habit => ({
  id: `h-${name}`,
  name,
  icon,
  weeklyGoal: 5,
  color: 'blue',
  archivedAt: null,
  pastGoals: [],
})
const names = (habits: Habit[]) => habits.map(({ name }) => name)

describe('swapOptions', () => {
  const MUAY_THAI = habit('Muay thai', 'dumbbell')
  const DIARY = habit('Diário eng-jap', 'writing')
  const CODE = habit('Tocar projetos', 'code')
  const CHINESE = habit('Duolingo chinês', 'languages')
  const ALL = [MUAY_THAI, DIARY, CODE, CHINESE]

  it('esporte se troca por esporte', () => {
    const { ideas } = swapOptions(MUAY_THAI, ALL)
    expect(ideas).toEqual(expect.arrayContaining(['Academia', 'Corrida no parque', 'Pular corda']))
  })

  it('programação, por estudar para uma prova', () => {
    expect(swapOptions(CODE, ALL).ideas).toContain('Estudo para uma prova')
  })

  it('os outros hábitos do mesmo assunto vêm primeiro, e os demais continuam na lista', () => {
    expect(names(swapOptions(DIARY, ALL).habits)).toEqual(['Tocar projetos', 'Duolingo chinês', 'Muay thai'])
    expect(names(swapOptions(CHINESE, ALL).habits)).toEqual(['Diário eng-jap', 'Tocar projetos', 'Muay thai'])
  })

  it('não sugere uma atividade que já é hábito da pessoa', () => {
    const { habits, ideas } = swapOptions(MUAY_THAI, [MUAY_THAI, habit('ACADEMIA ', 'dumbbell')])
    expect(names(habits)).toEqual(['ACADEMIA '])
    expect(ideas).not.toContain('Academia')
    expect(ideas).toContain('Natação')
  })

  it.each(['medicine', 'no-smoking', 'shower', null] as const)('não sugere nada no lugar de %s', (icon) => {
    expect(swapOptions(habit('Um hábito', icon), []).ideas).toEqual([])
  })

  it('sem imagem, os hábitos ficam na ordem em que estão', () => {
    expect(names(swapOptions(habit('Leitura'), ALL).habits)).toEqual(names(ALL))
  })
})

describe('swapName', () => {
  const GYM = habit('Academia')

  it('usa o nome de agora do outro hábito; se ele foi excluído, o que ficou guardado', () => {
    const swap = { date: '2026-12-30', activity: 'Nome antigo', otherHabitId: GYM.id }
    expect(swapName(swap, [GYM])).toBe('Academia')
    expect(swapName(swap, [])).toBe('Nome antigo')
    expect(swapName({ ...swap, activity: 'Corrida', otherHabitId: null }, [GYM])).toBe('Corrida')
  })
})

describe('swapOf', () => {
  it('acha a troca do dia', () => {
    const swap = { date: '2026-12-30', activity: 'Corrida', otherHabitId: null }
    const excuse = { id: 'e-1', habitId: 'h-1', reason: 'Chuva', from: '2026-12-29', to: '2026-12-31', swaps: [swap] }
    expect(swapOf(excuse, '2026-12-30')).toBe(swap)
    expect(swapOf(excuse, '2026-12-31')).toBeNull()
    expect(swapOf(null, '2026-12-30')).toBeNull()
  })
})
