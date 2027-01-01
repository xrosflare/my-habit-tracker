import { vi } from 'vitest'
import type { ExcuseInput, Habit, HabitCheck, HabitExcuse, HabitHistory, HabitInput, SwapChoice, User } from '../api/types'
import { withGoal } from '../habits/goals'
import { dayOfInstant } from '../lib/calendar'
import { json } from './api'

export const ANA: User = { id: 'u-ana', name: 'Ana Souza', username: 'ana', dev: false }
export const BRUNO: User = { id: 'u-bruno', name: 'Bruno Lima', username: 'bruno', dev: false }

export const GYM: Habit = {
  id: 'h-gym',
  name: 'Academia',
  weeklyGoal: 3,
  pastGoals: [],
  color: 'blue',
  icon: 'dumbbell',
  archivedAt: null,
}
export const READING: Habit = {
  id: 'h-reading',
  name: 'Leitura',
  weeklyGoal: 5,
  pastGoals: [],
  color: 'teal',
  icon: null,
  archivedAt: null,
}

/** Para onde a API manda o navegador depois de sair. */
export const CENTRAL_SIGN_OUT = 'http://localhost:8080/oidc/logout?id_token_hint=abc'

/** Os usuários fictícios do modo DEV. */
export const DEV_ANA: User = { ...ANA, dev: true }
export const DEV_BRUNO: User = { ...BRUNO, dev: true }

type Answer = () => Response | Promise<Response>

interface FakeServer {
  /** Quem está na sessão; `null` leva à Central. */
  user?: User | null
  /** API com `APP_ENV=DEV`: entra-se escolhendo um destes. Sem isso, é PROD. */
  devUsers?: User[]
  habits?: Habit[]
  /** Dias já marcados, por hábito. */
  checks?: Record<string, string[]>
  /** Justificativas já salvas. */
  excuses?: HabitExcuse[]
  /** Quando cada hábito foi criado; sem isso, 3 de março de 2026. */
  createdAt?: Record<string, string>
  /** Respostas trocadas, por `'PUT /api/habits/h-gym/checks/2026-12-26'`. */
  answers?: Record<string, Answer>
}

/**
 * Troca o `fetch` por um servidor em memória com as mesmas rotas da API:
 * gravar muda o que a leitura seguinte devolve. `answers` troca uma rota (para
 * simular erro ou lentidão) e pode mudar durante o teste.
 */
export function fakeServer({
  user = ANA,
  devUsers,
  habits = [],
  checks = {},
  excuses = [],
  createdAt = {},
  answers = {},
}: FakeServer = {}) {
  const state = {
    user,
    habits: [...habits],
    checks: Object.entries(checks).flatMap(([habitId, days]) => days.map((date): HabitCheck => ({ habitId, date }))),
    excuses: [...excuses],
    answers,
  }
  const createdOf = ({ id }: Habit) => createdAt[id] ?? '2026-03-03T12:00:00.000Z'
  const noContent = () => new Response(null, { status: 204 })

  function respond(method: string, url: URL, body: unknown): Response {
    const [, , area, id, kind, date, detail] = url.pathname.split('/')
    const route = `${method} ${url.pathname}`

    if (route === 'POST /api/auth/logout') {
      state.user = null
      return json(200, { redirectTo: devUsers ? '/entrar' : CENTRAL_SIGN_OUT })
    }
    if (url.pathname.startsWith('/api/auth/dev/')) {
      if (!devUsers) return json(404, { message: `Cannot ${route}` })
      if (method === 'GET') return json(200, devUsers)
      state.user = devUsers.find((item) => item.id === (body as { userId: string }).userId)!
      return noContent()
    }
    if (!state.user) return json(401, { message: 'Unauthorized' })
    if (route === 'GET /api/auth/me') return json(200, state.user)
    if (route === 'GET /api/habits') return json(200, state.habits)
    if (route === 'POST /api/habits') {
      const habit = { id: `h-${state.habits.length + 1}`, ...(body as HabitInput), pastGoals: [], archivedAt: null }
      state.habits.push(habit)
      return json(201, habit)
    }
    if (route === 'GET /api/habits/history') {
      const history = state.habits.map((habit): HabitHistory => {
        const months = state.checks.filter((check) => check.habitId === habit.id).map(({ date }) => date.slice(0, 7))
        return {
          ...habit,
          createdAt: createdOf(habit),
          months: [...new Set(months)]
            .sort()
            .map((month) => ({ month, count: months.filter((item) => item === month).length })),
        }
      })
      return json(200, history)
    }
    if (route === 'GET /api/habits/checks') {
      const from = url.searchParams.get('from')!
      const to = url.searchParams.get('to')!
      return json(200, state.checks.filter((check) => check.date >= from && check.date <= to))
    }
    if (route === 'GET /api/habits/excuses') return json(200, state.excuses)
    if (detail === 'swaps') {
      const { dates, activity, otherHabitId } = body as { dates: string[] } & SwapChoice
      const name = state.habits.find((habit) => habit.id === otherHabitId)?.name ?? activity
      const excuse = state.excuses.find((item) => item.id === date)!
      const swaps = excuse.swaps.filter((swap) => !dates.includes(swap.date))
      if (name) swaps.push(...dates.map((day) => ({ date: day, activity: name, otherHabitId: otherHabitId ?? null })))
      if (otherHabitId) state.checks.push(...dates.map((day) => ({ habitId: otherHabitId, date: day })))
      const changed = { ...excuse, swaps: swaps.sort((a, b) => a.date.localeCompare(b.date)) }
      state.excuses = state.excuses.map((item) => (item === excuse ? changed : item))
      return json(200, changed)
    }
    if (kind === 'excuses') {
      const swaps = state.excuses.find((excuse) => excuse.id === date)?.swaps ?? []
      const kept = state.excuses.filter((excuse) => excuse.id !== date)
      state.excuses = kept
      if (method === 'DELETE') return noContent()
      const input = body as ExcuseInput
      const excuse = {
        id: date ?? `e-${kept.length + 1}`,
        habitId: id,
        ...input,
        swaps: swaps.filter((swap) => input.from <= swap.date && swap.date <= input.to),
      }
      state.excuses = [...kept, excuse].sort((a, b) => a.from.localeCompare(b.from))
      return json(date ? 200 : 201, excuse)
    }
    if (kind === 'archive') {
      const archivedAt = method === 'PUT' ? new Date().toISOString() : null
      state.habits = state.habits.map((item) => (item.id === id ? { ...item, archivedAt } : item))
      return noContent()
    }
    if (area === 'habits' && date) {
      state.checks = state.checks.filter((check) => check.habitId !== id || check.date !== date)
      if (method === 'PUT') state.checks.push({ habitId: id, date })
      return noContent()
    }
    if (area === 'habits' && method === 'PATCH') {
      const { today, ...input } = body as HabitInput & { today: string }
      const old = state.habits.find((item) => item.id === id)!
      const { pastGoals } = withGoal(old, input.weeklyGoal, today, dayOfInstant(createdOf(old)))
      const habit = { ...old, ...input, pastGoals }
      state.habits = state.habits.map((item) => (item.id === id ? habit : item))
      return json(200, habit)
    }
    if (area === 'habits' && method === 'DELETE') {
      state.habits = state.habits.filter((item) => item.id !== id)
      return noContent()
    }
    throw new Error(`Chamada inesperada à API: ${route}`)
  }

  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const method = init?.method ?? 'GET'
    const url = new URL(String(input), 'http://localhost')
    const answer = state.answers[`${method} ${url.pathname}`]
    if (answer) return answer()
    return respond(method, url, typeof init?.body === 'string' ? JSON.parse(init.body) : undefined)
  })
  vi.stubGlobal('fetch', fetchMock)

  /** Chamadas feitas a um método, como `'PUT /api/…'`, com o corpo. */
  const calls = (method: string) =>
    fetchMock.mock.calls
      .filter(([, init]) => (init?.method ?? 'GET') === method)
      .map(([input, init]) => ({
        path: String(input),
        body: typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined,
      }))

  return { state, calls }
}

/** Resposta que o teste solta quando quiser, como uma API lenta. */
export function heldResponse() {
  let release!: (response: Response) => void
  const promise = new Promise<Response>((resolve) => {
    release = resolve
  })
  // Uma cópia por chamada: o corpo de uma resposta só se lê uma vez.
  return { answer: async () => (await promise).clone(), release }
}
