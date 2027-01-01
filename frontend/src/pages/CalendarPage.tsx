import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { HABIT_COLORS, type Habit, type HabitExcuse } from '../api/types'
import { DayDialog } from '../habits/DayDialog'
import { ExcuseDialog } from '../habits/ExcuseDialog'
import { HabitDialog } from '../habits/HabitDialog'
import { MonthSheet } from '../habits/MonthSheet'
import { SwapDialog } from '../habits/SwapDialog'
import { useHabitCalendar } from '../habits/useHabitCalendar'
import { WeekPanel } from '../habits/WeekPanel'
import { monthOf, parseMonth } from '../lib/calendar'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { useToday } from '../lib/useToday'
import styles from './CalendarPage.module.css'

interface Swapping {
  habit: Habit
  excuse: HabitExcuse
  day: string
  days: string[]
}

type OpenDialog = { kind: 'day'; day: string } | { kind: 'habit'; habit?: Habit }

/** Tela principal: a folha do mês (`?mes=2026-12`) e a semana de hoje. */
export function CalendarPage() {
  const today = useToday()
  const [params, setParams] = useSearchParams()
  const [dialog, setDialog] = useState<OpenDialog | null>(null)
  // Abre por cima da lista do dia, que continua lá quando ela fecha.
  const [excusing, setExcusing] = useState<{ habit: Habit; day: string } | null>(null)
  const [swapping, setSwapping] = useState<Swapping | null>(null)
  /** A justificativa recém-criada: quando a janela dela fecha, vem a pergunta da troca. */
  const created = useRef<HabitExcuse | null>(null)
  useDocumentTitle()

  // Mês inválido ou que ainda não chegou na URL: mostra o atual.
  const currentMonth = monthOf(today)
  const requested = parseMonth(params.get('mes'))
  const month = requested && requested < currentMonth ? requested : currentMonth

  const calendar = useHabitCalendar(month, today)
  const { habits } = calendar

  const closeDialog = () => setDialog(null)
  const openNew = () => setDialog({ kind: 'habit' })

  function openExcuse(habit: Habit, day: string) {
    // Uma janela fechada antes de o salvamento terminar pode ter deixado a resposta aqui.
    created.current = null
    setExcusing({ habit, day })
  }

  function openSwap(habit: Habit, excuse: HabitExcuse, day: string) {
    const days = calendar.swapDays(excuse)
    // Só com dias que ainda não chegaram, não há o que perguntar.
    if (days.length > 0) setSwapping({ habit, excuse, days, day: days.includes(day) ? day : days[days.length - 1] })
  }

  function closeExcuse({ habit, day }: { habit: Habit; day: string }) {
    setExcusing(null)
    const excuse = created.current
    created.current = null
    if (excuse) openSwap(habit, excuse, day)
  }

  // A primeira cor ainda sem uso; com todas usadas, recomeça a lista.
  const used = new Set(habits?.map((habit) => habit.color))
  const suggestedColor =
    HABIT_COLORS.find((color) => !used.has(color)) ?? HABIT_COLORS[(habits?.length ?? 0) % HABIT_COLORS.length]

  return (
    <main className={styles.page}>
      <MonthSheet
        month={month}
        today={today}
        calendar={calendar}
        onChangeMonth={(next) => setParams(next === currentMonth ? {} : { mes: next })}
        onOpenDay={(day) => setDialog({ kind: 'day', day })}
      />

      <div className={styles.side}>
        {calendar.status === 'error' && (
          <div className={styles.error} role="alert">
            <p>Não foi possível carregar os hábitos deste mês.</p>
            <button
              type="button"
              className="button button-outline"
              title="Carregar de novo os hábitos deste mês"
              onClick={calendar.retry}
            >
              Tentar de novo
            </button>
          </div>
        )}
        {habits ? (
          <WeekPanel
            habits={habits}
            hasArchived={calendar.archived.length > 0}
            today={today}
            calendar={calendar}
            onNew={openNew}
            onEdit={(habit) => setDialog({ kind: 'habit', habit })}
            onExcuse={openExcuse}
            onSwap={openSwap}
          />
        ) : (
          calendar.status === 'loading' && <p className="page-status">Carregando hábitos…</p>
        )}
      </div>

      {dialog?.kind === 'day' && (
        <DayDialog
          day={dialog.day}
          habits={habits ?? []}
          calendar={calendar}
          onClose={closeDialog}
          onNew={openNew}
          onExcuse={openExcuse}
          onSwap={openSwap}
        />
      )}
      {dialog?.kind === 'habit' && (
        <HabitDialog
          habit={dialog.habit}
          progress={dialog.habit && calendar.monthProgress(dialog.habit.id)}
          archived={calendar.archived}
          suggestedColor={suggestedColor}
          onSave={calendar.save}
          onArchive={calendar.archive}
          onUnarchive={calendar.unarchive}
          onRemove={calendar.remove}
          onClose={closeDialog}
        />
      )}
      {excusing && (
        <ExcuseDialog
          habit={excusing.habit}
          day={excusing.day}
          excuses={calendar.excusesOf(excusing.habit.id)}
          onSave={async (habit, input, id) => {
            const excuse = await calendar.saveExcuse(habit, input, id)
            if (!id) created.current = excuse
          }}
          onRemove={calendar.removeExcuse}
          onClose={() => closeExcuse(excusing)}
        />
      )}
      {swapping && (
        <SwapDialog
          {...swapping}
          habits={habits ?? []}
          onSave={calendar.saveSwaps}
          onClose={() => setSwapping(null)}
        />
      )}
    </main>
  )
}
