import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { habitsApi } from '../api/client'
import type { ExcuseInput, Habit, HabitExcuse, HabitHistory, HabitInput, SwapChoice } from '../api/types'
import { dayOfInstant, daysIn, formatDay, monthOf, monthRange, weekOf, type DayRange } from '../lib/calendar'
import { useToast } from '../toast/context'
import { failure } from '../toast/failure'
import type { DoneCount } from './doneCount'
import { coveredTimes, excuseOf, formatPeriod } from './excuses'
import { goalOn, withGoal, type GoalOn } from './goals'
import { unarchiveMessages } from './archive'
import type { MonthProgress } from './monthGoal'
import { streakOf, type Streak } from './streak'
import { swapName, swapOf } from './swaps'
import { firstMonth } from './yearSummary'

const checkKey = (habitId: string, day: string) => `${habitId}|${day}`

/** Dias feitos antes do mês, por hábito. */
function countBefore(month: string, history: HabitHistory[]): ReadonlyMap<string, number> {
  return new Map(
history.map(({ id, days }) => [id, days.filter((day) => monthOf(day) < month).length]),
  )
}

/** O dia do cadastro ou, se há marcas em meses de antes dele, o primeiro dia da história. */
function startOf(habit: HabitHistory): string {
  const created = dayOfInstant(habit.createdAt)
  const first = firstMonth(habit)
  return first < monthOf(created) ? monthRange(first).from : created
}

interface Loaded {
  key: string
  /** Os ativos e os arquivados, do mais antigo ao mais novo. */
  habits: Habit[]
  /** Todos os dias feitos, de todos os meses. */
  checks: ReadonlySet<string>
  /**
   * Dias feitos antes do mês mostrado, por hábito. Só se marca o mês mostrado ou
   * hoje, que vem depois: nenhuma marca feita aqui muda esta conta.
   */
  before: ReadonlyMap<string, number>
  /** O dia em que cada hábito foi cadastrado. */
  createdOn: ReadonlyMap<string, string>
  /** O dia em que cada hábito começou. */
  startedOn: ReadonlyMap<string, string>
  /** As de todos os hábitos, da mais antiga à mais nova. */
  excuses: HabitExcuse[]
}

export interface HabitCalendar {
  status: 'loading' | 'ready' | 'error'
  /** Os ativos. `null` até a primeira carga. Ao trocar de mês, continua com os que já tinha. */
  habits: Habit[] | null
  archived: Habit[]
  isChecked: (habitId: string, day: string) => boolean
  isPending: (habitId: string, day: string) => boolean
  /** Dias feitos na semana (domingo a sábado) em que está o dia. */
  weekCount: (habitId: string, day: string) => number
  /** Dias feitos no mês em que está o dia. */
  monthCount: (habitId: string, day: string) => number
  /** Qual vez foi a daquele dia do mês mostrado; `null` se não foi feito ou se o mês não carregou. */
  doneCount: (habitId: string, day: string) => DoneCount | null
  /** A justificativa que vale naquele dia, mesmo que ele tenha sido feito. */
  excuseOn: (habitId: string, day: string) => HabitExcuse | null
  /** Todas as justificativas do hábito, da mais antiga à mais nova. */
  excusesOf: (habitId: string) => HabitExcuse[]
  /** Dias justificados, e não feitos, no mês em que está o dia. */
  excusedCount: (habitId: string, day: string) => number
  /** O que foi feito no lugar do hábito naquele dia justificado; `null` se nada foi dito. */
  swapOn: (habitId: string, day: string) => string | null
  /** Dias trocados por outra atividade no mês em que está o dia. */
  swapCount: (habitId: string, day: string) => number
  /** Dias da justificativa que já chegaram e não foram feitos, do mês mostrado e do de hoje. */
  swapDays: (excuse: HabitExcuse) => string[]
  /** Quantas vezes da meta as justificativas cobrem na semana do dia. */
  weekCovered: (habit: Habit, day: string) => number
  /** As semanas seguidas com a meta batida, até hoje. */
  streak: (habitId: string) => Streak
  /** Como o hábito vai no mês de hoje, seja qual for o mês mostrado. */
  monthProgress: (habit: Habit) => MonthProgress
  /** Marca ou desmarca o dia. O resultado sai num aviso. */
  toggle: (habit: Habit, day: string) => Promise<void>
  /** Cria (sem `id`) ou altera um hábito. Rejeita se a API recusar. */
  save: (input: HabitInput, id?: string) => Promise<void>
  /** Exclui o hábito e as marcas dele. Rejeita se a API recusar. */
  remove: (habit: Habit) => Promise<void>
  /** Tira o hábito do dia a dia, sem perder nada. Rejeita se a API recusar. */
  archive: (habit: Habit) => Promise<void>
  /** Traz de volta um arquivado. Rejeita se a API recusar. */
  unarchive: (habit: Habit) => Promise<void>
  /** Cria (sem `id`) ou altera uma justificativa, e a devolve. Rejeita se a API recusar. */
  saveExcuse: (habit: Habit, input: ExcuseInput, id?: string) => Promise<HabitExcuse>
  /** Exclui a justificativa. Rejeita se a API recusar. */
  removeExcuse: (habit: Habit, excuse: HabitExcuse) => Promise<void>
  /** Troca o hábito por outra atividade nesses dias; `null` desfaz. Rejeita se a API recusar. */
  saveSwaps: (habit: Habit, excuse: HabitExcuse, dates: string[], choice: SwapChoice | null) => Promise<void>
  retry: () => void
}

/** Hábitos e marcas do usuário. Relê tudo ao trocar de mês, para pegar o que foi marcado em outro aparelho. */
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
  const key = `${month}|${attempt}`

  useEffect(() => {
    let cancelled = false

    async function load() {
      for (;;) {
        const before = writes.current
        const [habits, history, excuses] = await Promise.all([
          habitsApi.list(),
          habitsApi.history(),
          habitsApi.excuses(),
        ])
        if (cancelled) return
        if (writes.current !== before) continue
        const checks = new Set(history.flatMap(({ id, days }) => days.map((day) => checkKey(id, day))))
        setData({
          key,
          habits,
          checks,
          before: countBefore(month, history),
          createdOn: new Map(history.map(({ id, createdAt }) => [id, dayOfInstant(createdAt)])),
          startedOn: new Map(history.map((habit) => [habit.id, startOf(habit)])),
          excuses,
        })
        return
      }
    }

    load().catch(() => {
      if (!cancelled) setFailedKey(key)
    })
    return () => {
      cancelled = true
    }
  }, [key, month])

  const status = data?.key === key ? 'ready' : failedKey === key ? 'error' : 'loading'
  const all = data?.habits
  const habits = useMemo(() => all?.filter(({ archivedAt }) => archivedAt === null) ?? null, [all])
  const archived = useMemo(() => all?.filter(({ archivedAt }) => archivedAt !== null) ?? [], [all])
  const checks = data?.checks
  // Até a resposta chegar, `before` ainda é a conta do outro mês.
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

  const excuses = data?.excuses

  const excuseOn = useCallback(
    (habitId: string, day: string) => excuseOf(excuses ?? [], habitId, day),
    [excuses],
  )

  const excusesOf = useCallback(
    (habitId: string) => (excuses ?? []).filter((excuse) => excuse.habitId === habitId),
    [excuses],
  )

  /** Justificado de fato: um dia feito é só feito, mesmo dentro de uma justificativa. */
  const isExcused = useCallback(
    (habitId: string, day: string) => !isChecked(habitId, day) && excuseOn(habitId, day) !== null,
    [excuseOn, isChecked],
  )

  const excusedCount = useCallback(
    (habitId: string, day: string) =>
      daysIn(monthRange(monthOf(day))).filter((item) => isExcused(habitId, item)).length,
    [isExcused],
  )

  const swapOn = useCallback(
    (habitId: string, day: string) => {
      const swap = isExcused(habitId, day) ? swapOf(excuseOn(habitId, day), day) : null
      return swap && swapName(swap, all ?? [])
    },
    [all, excuseOn, isExcused],
  )

  const swapCount = useCallback(
    (habitId: string, day: string) =>
      daysIn(monthRange(monthOf(day))).filter((item) => swapOn(habitId, item) !== null).length,
    [swapOn],
  )

  const swapDays = useCallback(
    ({ habitId, from, to }: HabitExcuse) =>
      // Só os meses à vista: uma justificativa pode ter um ano, e seriam dias demais para escolher.
      daysIn({ from, to: to < today ? to : today }).filter(
        (day) => [month, currentMonth].includes(monthOf(day)) && !isChecked(habitId, day),
      ),
    [currentMonth, isChecked, month, today],
  )

  /** As vezes que as justificativas cobrem num intervalo, com as metas dadas. */
  const coveredIn = useCallback(
    (habitId: string, goals: GoalOn, range: DayRange) =>
      coveredTimes(
        goals,
        range,
        (day) => isChecked(habitId, day),
        (day) => isExcused(habitId, day),
      ),
    [isChecked, isExcused],
  )

  const weekCovered = useCallback(
    (habit: Habit, day: string) => coveredIn(habit.id, (item) => goalOn(habit, item), weekOf(day)),
    [coveredIn],
  )

  // Percorre todas as semanas de cada hábito: só de novo quando algo muda.
  const streaks = useMemo(() => {
    const days = new Map<string, string[]>((habits ?? []).map(({ id }) => [id, []]))
    for (const key of checks ?? []) {
      const [habitId, day] = key.split('|')
      days.get(habitId)?.push(day)
    }
    return new Map(
      (habits ?? []).map((habit) => [habit.id, streakOf(habit, days.get(habit.id) ?? [], excuses ?? [], today)]),
    )
  }, [checks, excuses, habits, today])

  const streak = useCallback((habitId: string) => streaks.get(habitId) ?? { current: 0, best: 0 }, [streaks])

  const createdOn = data?.createdOn
  const startedOn = data?.startedOn

  const monthProgress = useCallback(
    (habit: Habit) => {
      const habitId = habit.id
      const goalWith = (weeklyGoal: number): GoalOn => {
        const changed = withGoal(habit, weeklyGoal, today, createdOn?.get(habitId) ?? today)
        return (day) => goalOn(changed, day)
      }
      const range = monthRange(currentMonth)
      // Marcar ou justificar um dia de antes do cadastro adianta o começo.
      const start = startedOn?.get(habitId) ?? today
      const from =
        daysIn({ from: range.from, to: today }).find(
          (day) => day >= start || isChecked(habitId, day) || isExcused(habitId, day),
        ) ?? today
      return {
        today,
        from,
        count: monthCount(habitId, today),
        doneToday: isChecked(habitId, today),
        excusedToday: isExcused(habitId, today),
        swappedToday: swapOn(habitId, today) !== null,
        daysOff: daysIn({ from: today, to: range.to }).filter((day) => isExcused(habitId, day)).length,
        goalWith,
        covered: (weeklyGoal: number) => coveredIn(habitId, goalWith(weeklyGoal), { from, to: range.to }),
      }
    },
    [coveredIn, createdOn, currentMonth, isChecked, isExcused, monthCount, startedOn, swapOn, today],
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
      const goal = goalOn(habit, day)
      const reachesGoal = marking && weekCount(habit.id, day) + 1 === goal
      const date = formatDay(day)

      setPending((current) => new Set(current).add(id))
      try {
        await write(async () => {
          await toast.action(marking ? habitsApi.check(habit.id, day) : habitsApi.uncheck(habit.id, day), {
            loading: marking ? 'Marcando…' : 'Desmarcando…',
            success: marking
              ? {
                  message: `“${habit.name}”: ${date} marcado.`,
                  description: reachesGoal ? `Meta da semana batida: ${goal} de ${goal}.` : undefined,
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
        const saved = await toast.action(id ? habitsApi.update(id, input, today) : habitsApi.create(input), {
          loading: 'Salvando hábito…',
          success: (habit) => (id ? `Alterações em “${habit.name}” salvas.` : `“${habit.name}” criado.`),
          error: failure('Não foi possível salvar o hábito.'),
        })
        setData((current) => {
          if (!current) return current
          const habits = id
            ? current.habits.map((habit) => (habit.id === id ? saved : habit))
            : [...current.habits, saved]
          if (id) return { ...current, habits }
          return {
            ...current,
            habits,
            createdOn: new Map(current.createdOn).set(saved.id, today),
            startedOn: new Map(current.startedOn).set(saved.id, today),
          }
        })
      }),
    [toast, today, write],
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

  /** Troca só a data do arquivamento na lista: o resto do hábito continua carregado. */
  const setArchivedAt = useCallback(
    (id: string, archivedAt: string | null) =>
      setData((current) =>
        current
          ? { ...current, habits: current.habits.map((habit) => (habit.id === id ? { ...habit, archivedAt } : habit)) }
          : current,
      ),
    [],
  )

  const archive = useCallback(
    (habit: Habit) =>
      write(async () => {
        await toast.action(habitsApi.archive(habit.id), {
          loading: 'Arquivando hábito…',
          success: {
            message: `“${habit.name}” arquivado.`,
            description: 'Os dias marcados continuam na Visão do ano, e lá dá para reativar.',
          },
          error: failure('Não foi possível arquivar o hábito.'),
        })
        // A hora certa é a do servidor; aqui só importa que ele não está mais ativo.
        setArchivedAt(habit.id, `${today}T12:00:00.000Z`)
      }),
    [setArchivedAt, toast, today, write],
  )

  const unarchive = useCallback(
    (habit: Habit) =>
      write(async () => {
        await toast.action(habitsApi.unarchive(habit.id), unarchiveMessages(habit))
        setArchivedAt(habit.id, null)
      }),
    [setArchivedAt, toast, write],
  )

  const saveExcuse = useCallback(
    (habit: Habit, input: ExcuseInput, id?: string) =>
      write(async () => {
        const saved = await toast.action(
          id ? habitsApi.updateExcuse(habit.id, id, input) : habitsApi.createExcuse(habit.id, input),
          {
            loading: 'Salvando justificativa…',
            success: (excuse) => `“${habit.name}” justificado: ${formatPeriod(excuse)}.`,
            error: failure('Não foi possível salvar a justificativa.'),
          },
        )
        setData((current) => {
          if (!current) return current
          const others = current.excuses.filter((excuse) => excuse.id !== saved.id)
          return { ...current, excuses: [...others, saved].sort((a, b) => (a.from < b.from ? -1 : 1)) }
        })
        return saved
      }),
    [toast, write],
  )

  const saveSwaps = useCallback(
    (habit: Habit, excuse: HabitExcuse, dates: string[], choice: SwapChoice | null) =>
      write(async () => {
        const other = habits?.find(({ id }) => id === choice?.otherHabitId)
        const when = dates.length === 1 ? `em ${formatDay(dates[0])}` : `em ${dates.length} dias`
        const undone = excuse.swaps.some((swap) => dates.includes(swap.date) && swap.otherHabitId !== null)
        const saved = await toast.action(habitsApi.setSwaps(habit.id, excuse.id, dates, choice), {
          loading: choice ? 'Salvando troca…' : 'Desfazendo troca…',
          success: choice
            ? {
                message: `“${habit.name}” trocado por “${other?.name ?? choice.activity}” ${when}.`,
                description: other && `“${other.name}” também foi marcado como feito.`,
              }
            : {
                message: `Troca de “${habit.name}” desfeita ${when}.`,
                description: undone ? 'O outro hábito continua marcado. Se não fez, desmarque-o no dia.' : undefined,
              },
          error: failure('Não foi possível salvar a troca.'),
        })
        setData((current) => {
          if (!current) return current
          const marked = other ? dates.map((date) => checkKey(other.id, date)) : []
          return {
            ...current,
            checks: new Set([...current.checks, ...marked]),
            excuses: current.excuses.map((item) => (item.id === saved.id ? saved : item)),
          }
        })
      }),
    [habits, toast, write],
  )

  const removeExcuse = useCallback(
    (habit: Habit, excuse: HabitExcuse) =>
      write(async () => {
        await toast.action(habitsApi.removeExcuse(habit.id, excuse.id), {
          loading: 'Excluindo justificativa…',
          success: `Justificativa de “${habit.name}” excluída.`,
          error: failure('Não foi possível excluir a justificativa.'),
        })
        setData((current) =>
          current ? { ...current, excuses: current.excuses.filter((item) => item.id !== excuse.id) } : current,
        )
      }),
    [toast, write],
  )

  const retry = useCallback(() => setAttempt((value) => value + 1), [])

  return useMemo(
    () => ({
      status,
      habits,
      archived,
      isChecked,
      isPending,
      weekCount,
      monthCount,
      doneCount,
      excuseOn,
      excusesOf,
      excusedCount,
      swapOn,
      swapCount,
      swapDays,
      weekCovered,
      streak,
      monthProgress,
      toggle,
      save,
      remove,
      archive,
      unarchive,
      saveExcuse,
      removeExcuse,
      saveSwaps,
      retry,
    }),
    [
      status,
      habits,
      archived,
      isChecked,
      isPending,
      weekCount,
      monthCount,
      doneCount,
      excuseOn,
      excusesOf,
      excusedCount,
      swapOn,
      swapCount,
      swapDays,
      weekCovered,
      streak,
      monthProgress,
      toggle,
      save,
      remove,
      archive,
      unarchive,
      saveExcuse,
      removeExcuse,
      saveSwaps,
      retry,
    ],
  )
}
