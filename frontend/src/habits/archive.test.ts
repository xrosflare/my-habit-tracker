import { describe, expect, it } from 'vitest'
import { GYM, READING } from '../test/habits'
import { archivedNamed } from './archive'

describe('archivedNamed', () => {
  const archived = [GYM, { ...READING, name: 'Inglês às 7h' }]

  it.each(['Academia', ' academia ', 'ACADEMIA'])('acha o arquivado de mesmo nome (%j)', (name) => {
    expect(archivedNamed(name, archived)).toBe(GYM)
  })

  it('compara também com acento, e não aceita só o começo do nome', () => {
    expect(archivedNamed('INGLÊS ÀS 7H', archived)).toBe(archived[1])
    expect(['', 'Acad', 'Ingles as 7h'].map((name) => archivedNamed(name, archived))).toEqual([
      undefined,
      undefined,
      undefined,
    ])
  })
})
