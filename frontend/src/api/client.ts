import type { AuthOptions, Habit, HabitCheck, HabitHistory, HabitInput, User } from './types'

const BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

let unauthorizedHandler: (() => void) | null = null

/**
 * Chamado a cada 401 da API: sem sessão, ou a sessão acabou (saiu em outra
 * aba, ficou parada demais, usuário desativado...). Quem registra decide se
 * havia uma sessão a encerrar.
 */
export function onUnauthorized(handler: (() => void) | null) {
  unauthorizedHandler = handler
}

/** Requisições em andamento, para mostrar que o app está trabalhando. */
let inFlight = 0
const activityListeners = new Set<() => void>()

function changeInFlight(delta: number) {
  inFlight += delta
  for (const listener of activityListeners) listener()
}

export const apiActivity = {
  subscribe(listener: () => void) {
    activityListeners.add(listener)
    return () => {
      activityListeners.delete(listener)
    }
  },
  pending: () => inFlight,
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  json?: unknown
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  changeInFlight(1)
  try {
    return await send<T>(path, options)
  } finally {
    changeInFlight(-1)
  }
}

async function send<T>(path: string, { json, headers, ...init }: RequestOptions): Promise<T> {
  const finalHeaders = new Headers(headers)
  finalHeaders.set('Accept', 'application/json')
  if (json !== undefined) finalHeaders.set('Content-Type', 'application/json')

  let response: Response
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...init,
      // A sessão vai no cookie HttpOnly, que o JavaScript não lê: o navegador
      // o manda sozinho, também para uma API em outra origem (VITE_API_URL).
      credentials: 'include',
      headers: finalHeaders,
      body: json === undefined ? undefined : JSON.stringify(json),
    })
  } catch {
    throw new ApiError(0, 'Não foi possível conectar ao servidor. Verifique se a API está rodando.')
  }

  if (response.status === 204) return undefined as T

  const data: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    if (response.status === 401) unauthorizedHandler?.()
    throw new ApiError(response.status, errorMessage(response.status, data))
  }
  return data as T
}

function errorMessage(status: number, data: unknown): string {
  if (status === 429) return 'Muitas tentativas seguidas. Aguarde um pouco e tente de novo.'
  const message = (data as { message?: unknown } | null)?.message
  // Erros de validação vêm como "campo: mensagem"; as mensagens já dizem qual é o campo.
  if (Array.isArray(message)) return message.map((item) => String(item).replace(/^[\w.]+: /, '')).join('\n')
  if (typeof message === 'string' && status !== 401) return message
  if (status === 401) return 'Sua sessão terminou. Escolha o usuário de novo.'
  return 'O servidor não conseguiu atender o pedido. Tente de novo em instantes.'
}

export const authApi = {
  options: () => request<AuthOptions>('/auth/options'),
  /** Entra como um dos usuários de desenvolvimento (provisório, até o login da Central). */
  devLogin: (userId: string) => request<User>('/auth/dev-login', { method: 'POST', json: { userId } }),
  /** Encerra a sessão no servidor: o cookie deixa de valer na hora. */
  logout: () => request<void>('/auth/logout', { method: 'POST' }),
  me: () => request<User>('/auth/me'),
}

const habitPath = (id: string) => `/habits/${encodeURIComponent(id)}`
const checkPath = (id: string, date: string) => `${habitPath(id)}/checks/${encodeURIComponent(date)}`

export const habitsApi = {
  list: () => request<Habit[]>('/habits'),
  create: (data: HabitInput) => request<Habit>('/habits', { method: 'POST', json: data }),
  update: (id: string, data: HabitInput) => request<Habit>(habitPath(id), { method: 'PATCH', json: data }),
  remove: (id: string) => request<void>(habitPath(id), { method: 'DELETE' }),
  /** Criação e dias feitos por mês de cada hábito, para a visão do ano. */
  history: () => request<HabitHistory[]>('/habits/history'),
  /** Dias marcados no intervalo (com as pontas), de todos os hábitos. */
  checks: (from: string, to: string) =>
    request<HabitCheck[]>(`/habits/checks?${new URLSearchParams({ from, to }).toString()}`),
  check: (id: string, date: string) => request<void>(checkPath(id, date), { method: 'PUT' }),
  uncheck: (id: string, date: string) => request<void>(checkPath(id, date), { method: 'DELETE' }),
}
