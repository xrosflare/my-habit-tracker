import { afterEach, describe, expect, it, vi } from 'vitest'
import { json } from '../test/api'
import { ApiError, authApi, habitsApi, onUnauthorized } from './client'

function stubFetch(answer: () => Response | Promise<Response>) {
  const fetchMock = vi.fn<typeof fetch>(async () => answer())
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const input = { name: 'Academia', weeklyGoal: 3, color: 'blue', icon: 'dumbbell' } as const

afterEach(() => onUnauthorized(null))

describe('cliente da API', () => {
  it('manda o cookie da sessão e o corpo em JSON', async () => {
    const fetchMock = stubFetch(() => json(201, { id: 'h1', ...input }))

    await expect(habitsApi.create(input)).resolves.toEqual({ id: 'h1', ...input })

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/habits')
    expect(init).toMatchObject({ method: 'POST', credentials: 'include', body: JSON.stringify(input) })
    expect(new Headers(init?.headers).get('Content-Type')).toBe('application/json')
  })

  it('monta as rotas das marcas', async () => {
    const fetchMock = stubFetch(() => new Response(null, { status: 204 }))

    await habitsApi.check('h1', '2026-12-26')
    await habitsApi.uncheck('h1', '2026-12-26')

    expect(fetchMock.mock.calls.map(([url, init]) => `${init?.method} ${String(url)}`)).toEqual([
      'PUT /api/habits/h1/checks/2026-12-26',
      'DELETE /api/habits/h1/checks/2026-12-26',
    ])
  })

  it('ao editar, manda junto o dia da pessoa', async () => {
    const fetchMock = stubFetch(() => json(200, { id: 'h1', ...input }))

    await habitsApi.update('h1', input, '2026-12-26')

    const [url, init] = fetchMock.mock.calls[0]
    expect(`${init?.method} ${String(url)}`).toBe('PATCH /api/habits/h1')
    expect(init?.body).toBe(JSON.stringify({ ...input, today: '2026-12-26' }))
  })

  it('monta as rotas de arquivar e reativar', async () => {
    const fetchMock = stubFetch(() => new Response(null, { status: 204 }))

    await habitsApi.archive('h1')
    await habitsApi.unarchive('h1')

    expect(fetchMock.mock.calls.map(([url, init]) => `${init?.method} ${String(url)}`)).toEqual([
      'PUT /api/habits/h1/archive',
      'DELETE /api/habits/h1/archive',
    ])
  })

  it('monta as rotas das justificativas, com o corpo em JSON', async () => {
    const excuse = { reason: 'Faltou luz', from: '2026-12-30', to: '2026-12-31' }
    const fetchMock = stubFetch(() => json(200, { id: 'e1', habitId: 'h1', ...excuse }))

    await habitsApi.excuses()
    await habitsApi.createExcuse('h1', excuse)
    await habitsApi.updateExcuse('h1', 'e1', excuse)
    await habitsApi.setSwaps('h1', 'e1', ['2026-12-30'], { activity: 'Pular corda' })
    await habitsApi.setSwaps('h1', 'e1', ['2026-12-30'], null)
    fetchMock.mockImplementation(async () => new Response(null, { status: 204 }))
    await expect(habitsApi.removeExcuse('h1', 'e1')).resolves.toBeUndefined()

    expect(
      fetchMock.mock.calls.map(([url, init]) => [`${init?.method ?? 'GET'} ${String(url)}`, init?.body]),
    ).toEqual([
      ['GET /api/habits/excuses', undefined],
      ['POST /api/habits/h1/excuses', JSON.stringify(excuse)],
      ['PUT /api/habits/h1/excuses/e1', JSON.stringify(excuse)],
      ['PUT /api/habits/h1/excuses/e1/swaps', JSON.stringify({ dates: ['2026-12-30'], activity: 'Pular corda' })],
      // Sem escolha, só os dias: a API desfaz a troca deles.
      ['PUT /api/habits/h1/excuses/e1/swaps', JSON.stringify({ dates: ['2026-12-30'] })],
      ['DELETE /api/habits/h1/excuses/e1', undefined],
    ])
  })

  it('consulta as marcas de um intervalo', async () => {
    const fetchMock = stubFetch(() => json(200, []))

    await habitsApi.checks('2026-12-01', '2026-12-31')

    expect(fetchMock.mock.calls[0][0]).toBe('/api/habits/checks?from=2026-12-01&to=2026-12-31')
  })

  it('busca a história dos hábitos', async () => {
    const fetchMock = stubFetch(() => json(200, []))

    await expect(habitsApi.history()).resolves.toEqual([])

    expect(fetchMock.mock.calls[0][0]).toBe('/api/habits/history')
  })

  it('mostra a mensagem da API e tira o nome do campo das de validação', async () => {
    stubFetch(() => json(409, { message: 'Você já tem um hábito com esse nome' }))
    await expect(habitsApi.create(input)).rejects.toEqual(
      new ApiError(409, 'Você já tem um hábito com esse nome'),
    )

    stubFetch(() => json(400, { message: ['name: Informe o nome do hábito'] }))
    await expect(habitsApi.create(input)).rejects.toThrow(/^Informe o nome do hábito$/)
  })

  it('ao sair, devolve para onde o navegador vai', async () => {
    const redirectTo = 'http://localhost:8080/oidc/logout'
    const fetchMock = stubFetch(() => json(200, { redirectTo }))

    await expect(authApi.logout()).resolves.toEqual({ redirectTo })

    const [url, init] = fetchMock.mock.calls[0]
    expect(`${init?.method} ${String(url)}`).toBe('POST /api/auth/logout')
  })

  it('avisa quando a sessão acabou (401)', async () => {
    const handler = vi.fn()
    onUnauthorized(handler)
    stubFetch(() => json(401, { message: 'Unauthorized' }))

    await expect(authApi.me()).rejects.toMatchObject({ status: 401 })
    expect(handler).toHaveBeenCalledOnce()
  })

  it('sem conexão, explica o que conferir', async () => {
    stubFetch(() => Promise.reject(new TypeError('Failed to fetch')))

    await expect(habitsApi.list()).rejects.toThrow('Não foi possível conectar ao servidor')
  })
})
