import { describe, expect, it } from 'vitest'
import { HABIT_ICONS } from '../api/types'
import { cheerFor, closing, KEPT, PAUSED, SWAPPED } from './cheers'
import type { Tier } from './monthGoal'

const TIERS: Tier[] = ['start', 'steady', 'push', 'close', 'done']
const goal = (target: number, tier: Tier, daysLeft: number, covered = 0) => ({
  target,
  tier,
  daysLeft,
  covered,
  percent: 0,
})

describe('cheerFor', () => {
  it.each([null, ...HABIT_ICONS])('a imagem %s tem uma frase para cada faixa', (icon) => {
    const phrases = TIERS.map((tier) => cheerFor(icon, tier))
    expect(phrases.every((text) => /[.!?]$/.test(text))).toBe(true)
    expect(new Set(phrases).size).toBe(TIERS.length)
  })

  it('fala do assunto do hábito; sem imagem, vale para qualquer um', () => {
    expect(cheerFor('book', 'start')).toMatch(/história/)
    expect(cheerFor('dumbbell', 'start')).toMatch(/repetição/)
    expect(cheerFor(null, 'start')).toMatch(/Todo hábito/)
  })
})

describe('Com justificativa', () => {
  it('a meta mantida, a pausa e a troca têm palavras próprias, que terminam a frase', () => {
    for (const { greeting, cheer } of [KEPT, PAUSED, SWAPPED]) {
      expect(greeting).not.toMatch(/batida/)
      expect(cheer).toMatch(/\.$/)
    }
  })
})

describe('closing', () => {
  it('até 60%, diz quantas vezes faltam', () => {
    expect(closing(goal(22, 'start', 25), 2, '2026-12')).toBe('Faltam 20 para a meta de dezembro.')
    expect(closing(goal(4, 'steady', 9), 3, '2026-12')).toBe('Falta 1 para a meta de dezembro.')
  })

  it('perto da meta, mostra que ainda dá tempo', () => {
    expect(closing(goal(22, 'push', 8), 16, '2026-12')).toBe(
      'Faltam 6 para os 100%, e dezembro ainda tem 8 dias. Dá tempo!',
    )
    expect(closing(goal(22, 'close', 1), 21, '2026-12')).toBe(
      'Falta 1 para os 100%, e dezembro ainda tem 1 dia. Dá tempo!',
    )
  })

  it('quando a meta não cabe mais no mês, não promete os 100%', () => {
    expect(closing(goal(22, 'push', 3), 15, '2026-12')).toBe('Ainda dá para fechar dezembro com 18.')
    expect(closing(goal(22, 'push', 0), 15, '2026-12')).toBe('Dezembro fecha com 15. Em janeiro, a conta recomeça.')
  })

  it('o que as justificativas cobrem não falta', () => {
    expect(closing(goal(22, 'push', 8, 2), 14, '2026-12')).toBe(
      'Faltam 6 para os 100%, e dezembro ainda tem 8 dias. Dá tempo!',
    )
  })

  it('com a meta mantida, separa o que foi feito do que foi coberto', () => {
    expect(closing(goal(22, 'done', 3, 2), 20, '2026-12')).toBe(
      'Você fez 20, e as justificativas cobrem as 2 que faltaram.',
    )
    expect(closing(goal(22, 'done', 3, 1), 21, '2026-12')).toBe(
      'Você fez 21, e as justificativas cobrem a que faltou.',
    )
  })

  it('com a meta batida, comemora, e conta o que passar dela', () => {
    expect(closing(goal(22, 'done', 3), 22, '2026-12')).toBe('Os 100% de dezembro são seus.')
    expect(closing(goal(22, 'done', 3), 23, '2026-12')).toBe('Já é 1 além da meta de dezembro.')
    expect(closing(goal(22, 'done', 3), 25, '2026-12')).toBe('Já são 3 além da meta de dezembro.')
  })
})
