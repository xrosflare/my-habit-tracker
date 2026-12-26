import { describe, expect, it } from 'vitest'
import { capitalize, initialOf } from './text'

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
