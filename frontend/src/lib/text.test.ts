import { describe, expect, it } from 'vitest'
import { capitalize, initialOf, times } from './text'

describe('initialOf', () => {
  it.each([
    ['Academia', 'A'],
    ['água', 'Á'],
    ['  leitura', 'L'],
    ['"Violão"', 'V'],
    ['5 km de corrida', '5'],
    ['🏃 corrida', 'C'],
    ['...', ''],
    ['', ''],
  ])('de %j é %j', (name, initial) => {
    expect(initialOf(name)).toBe(initial)
  })
})

describe('capitalize', () => {
  it('muda só a primeira letra', () => {
    expect(capitalize('quarta-feira')).toBe('Quarta-feira')
    expect(capitalize('')).toBe('')
  })
})

describe('times', () => {
  it('só um fica no singular', () => {
    expect([0, 1, 2].map(times)).toEqual(['0 vezes', '1 vez', '2 vezes'])
  })
})
