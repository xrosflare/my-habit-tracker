import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { habitsApi } from '../api/client'
import type { Habit, HabitCheck, HabitHistory, HabitInput } from '../api/types'
import { daysIn, formatDay, monthOf, monthRange, weekOf, type DayRange } from '../lib/calendar'
import { useToast } from '../toast/context'
import { failure } from '../toast/failure'
import type { DoneCount } from './doneCount'

const checkKey = (habitId: string, day: string) => `${habitId}|${day}`

/** O mês inteiro, com as semanas das pontas completas, para contar a meta delas. */
function sheetRange(month: string): DayRange {
  const { from, to } = monthRange(month)
  return { from: weekOf(from).from, to: weekOf(to).to }
}

/** Dias feitos antes do mês, por hábito. */
function countBefore(month: string, history: HabitHistory[]): ReadonlyMap<string, number> {
  return new Map(
    history.map(({ id, months }) => [
      id,
      months.filter((item) => item.month < month).reduce((total, { count }) => total + count, 0),
    ]),
  )
}

interface Loaded {
  key: string
  habits: Habit[]
  checks: ReadonlySet<string>
  /**
   * Dias feitos antes do mês mostrado, por hábito. Só se marca o mês mostrado ou
   * hoje, que vem depois: nenhuma marca feita aqui muda esta conta.
   */
  before: ReadonlyMap<string, number>
}

export interface HabitCalendar {
  status: 'loading' | 'ready' | 'error'
  /** `null` até a primeira carga. Ao trocar de mês, continua com os que já tinha. */
  habits: Habit[] | null
  isChecked: (habitId: string, day: string) => boolean
  isPending: (habitId: string, day: string) => boolean
  /** Dias feitos na semana (domingo a sábado) em que está o dia. */
  weekCount: (habitId: string, day: string) => number
  /** Dias feitos no mês em que está o dia. */
  monthCount: (habitId: string, day: string) => number
  /** Qual vez foi a daquele dia do mês mostrado; `null` se não foi feito ou se o mês não carregou. */
  doneCount: (habitId: string, day: string) => DoneCount | null
  /** Marca ou desmarca o dia. O resultado sai num aviso. */
  toggle: (habit: Habit, day: string) => Promise<void>
  /** Cria (sem `id`) ou altera um hábito. Rejeita se a API recusar. */
  save: (input: HabitInput, id?: string) => Promise<void>
  /** Exclui o hábito e as marcas dele. Rejeita se a API recusar. */
  remove: (habit: Habit) => Promise<void>
  retry: () => void
}

/** Hábitos e marcas do usuário para o mês mostrado e o mês de hoje. */
export function useHabitCalendar(month: string, today: string): HabitCalendar {
  const toast = useToast()
  const [data, setData] = useState<Loaded | null>(null)
  const [failedKey, setFailedKey] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set())
  // Muda no começo e no fim de cada gravação: uma leitura que cruzou com uma
  // gravação pode ter vindo sem ela, e é refeita.
  const writes = useRef(0)

  const currentMonth = monthOf(today)
  const key = `${month}|${currentMonth}|${attempt}`

  useEffect(() => {
    let cancelled = false

    async function load() {
      // O mês de hoje vem sempre: o painel conta a semana e o mês dele.
      const ranges = [...new Set([month, currentMonth])].map(sheetRange)
      for (;;) {
        const before = writes.current
        const [habits, history, ...lists] = await Promise.all([
          habitsApi.list(),
          habitsApi.history(),
          ...ranges.map(({ from, to }) => habitsApi.checks(from, to)),
        ] as [Promise<Habit[]>, Promise<HabitHistory[]>, ...Promise<HabitCheck[]>[]])
        if (cancelled) return
        if (writes.current !== before) continue
        const checks = new Set(lists.flat().map(({ habitId, date }) => checkKey(habitId, date)))
        setData({ key, habits, checks, before: countBefore(month, history) })
        return
      }
    }

    load().catch(() => {
      if (!cancelled) setFailedKey(key)
    })
    return () => {
      cancelled = true
    }
  }, [key, month, currentMonth])

  const status = data?.key === key ? 'ready' : failedKey === key ? 'error' : 'loading'
  const habits = data?.habits ?? null
  const checks = data?.checks
  // Enquanto o mês não chega, só há marcas da ponta dele: a conta sairia errada.
  const before = status === 'ready' ? data?.before : undefined

  const isChecked = useCallback(
    (habitId: string, day: string) => checks?.has(checkKey(habitId, day)) ?? false,
    [checks],
  )

  const isPending = useCallback((habitId: string, day: string) => pending.has(checkKey(habitId, day)), [pending])

  const weekCount = useCallback(
    (habitId: string, day: string) => daysIn(weekOf(day)).filter((item) => isChecked(habitId, item)).length,
    [isChecked],
  )

  const monthCount = useCallback(
    (habitId: string, day: string) =>
      daysIn(monthRange(monthOf(day))).filter((item) => isChecked(habitId, item)).length,
    [isChecked],
  )

  const doneCount = useCallback(
    (habitId: string, day: string) => {
      if (!before || !isChecked(habitId, day)) return null
      const until = { from: monthRange(monthOf(day)).from, to: day }
      const inMonth = daysIn(until).filter((item) => isChecked(habitId, item)).length
      return { inMonth, total: (before.get(habitId) ?? 0) + inMonth }
    },
    [before, isChecked],
  )

  /** Roda uma gravação e conta o começo e o fim dela em `writes`. */
  const write = useCallback(async <T,>(run: () => Promise<T>): Promise<T> => {
    writes.current += 1
    try {
      return await run()
    } finally {
      writes.current += 1
    }
  }, [])

  const toggle = useCallback(
    async (habit: Habit, day: string) => {
      const id = checkKey(habit.id, day)
      const marking = !isChecked(habit.id, day)
      const reachesGoal = marking && weekCount(habit.id, day) + 1 === habit.weeklyGoal
      const date = formatDay(day)

      setPending((current) => new Set(current).add(id))
      try {
        await write(async () => {
          await toast.action(marking ? habitsApi.check(habit.id, day) : habitsApi.uncheck(habit.id, day), {
            loading: marking ? 'Marcando…' : 'Desmarcando…',
            success: marking
              ? {
                  message: `“${habit.name}”: ${date} marcado.`,
                  description: reachesGoal ? `Meta da semana batida: ${habit.weeklyGoal} de ${habit.weeklyGoal}.` : undefined,
                }
              : `“${habit.name}”: ${date} desmarcado.`,
            error: failure(marking ? 'Não foi possível marcar o dia.' : 'Não foi possível desmarcar o dia.'),
          })
          setData((current) => {
            if (!current) return current
            const next = new Set(current.checks)
            if (marking) next.add(id)
            else next.delete(id)
            return { ...current, checks: next }
          })
        })
      } catch {
        // O aviso vermelho já explicou, e o dia continua como estava.
      } finally {
        setPending((current) => {
          const next = new Set(current)
          next.delete(id)
          return next
        })
      }
    },
    [isChecked, toast, weekCount, write],
  )

  const save = useCallback(
    (input: HabitInput, id?: string) =>
      write(async () => {
        const saved = await toast.action(id ? habitsApi.update(id, input) : habitsApi.create(input), {
          loading: 'Salvando hábito…',
          success: (habit) => (id ? `Alterações em “${habit.name}” salvas.` : `“${habit.name}” criado.`),
          error: failure('Não foi possível salvar o hábito.'),
        })
        setData((current) => {
          if (!current) return current
          const habits = id
            ? current.habits.map((habit) => (habit.id === id ? saved : habit))
            : [...current.habits, saved]
          return { ...current, habits }
        })
      }),
    [toast, write],
  )

  const remove = useCallback(
    (habit: Habit) =>
      write(async () => {
        await toast.action(habitsApi.remove(habit.id), {
          loading: 'Excluindo hábito…',
          success: `“${habit.name}” excluído.`,
          error: failure('Não foi possível excluir o hábito.'),
        })
        setData((current) =>
          current ? { ...current, habits: current.habits.filter((item) => item.id !== habit.id) } : current,
        )
      }),
    [toast, write],
  )

  const retry = useCallback(() => setAttempt((value) => value + 1), [])

  return useMemo(
    () => ({ status, habits, isChecked, isPending, weekCount, monthCount, doneCount, toggle, save, remove, retry }),
    [status, habits, isChecked, isPending, weekCount, monthCount, doneCount, toggle, save, remove, retry],
  )
}
