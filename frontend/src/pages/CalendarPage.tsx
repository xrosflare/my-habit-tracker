import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { HABIT_COLORS, type Habit } from '../api/types'
import { DayDialog } from '../habits/DayDialog'
import { ExcuseDialog } from '../habits/ExcuseDialog'
import { HabitDialog } from '../habits/HabitDialog'
import { MonthSheet } from '../habits/MonthSheet'
import { useHabitCalendar } from '../habits/useHabitCalendar'
import { WeekPanel } from '../habits/WeekPanel'
import { monthOf, parseMonth } from '../lib/calendar'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { useToday } from '../lib/useToday'
import styles from './CalendarPage.module.css'

type OpenDialog = { kind: 'day'; day: string } | { kind: 'habit'; habit?: Habit }

/** Tela principal: a folha do mês (`?mes=2026-12`) e a semana de hoje. */
export function CalendarPage() {
  const today = useToday()
  const [params, setParams] = useSearchParams()
  const [dialog, setDialog] = useState<OpenDialog | null>(null)
  // Abre por cima da lista do dia, que continua lá quando ela fecha.
  const [excusing, setExcusing] = useState<{ habit: Habit; day: string } | null>(null)
  useDocumentTitle()

  // Mês inválido ou que ainda não chegou na URL: mostra o atual.
  const currentMonth = monthOf(today)
  const requested = parseMonth(params.get('mes'))
  const month = requested && requested < currentMonth ? requested : currentMonth

  const calendar = useHabitCalendar(month, today)
  const { habits } = calendar

  const closeDialog = () => setDialog(null)
  const openNew = () => setDialog({ kind: 'habit' })
  const openExcuse = (habit: Habit, day: string) => setExcusing({ habit, day })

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
            today={today}
            calendar={calendar}
            onNew={openNew}
            onEdit={(habit) => setDialog({ kind: 'habit', habit })}
            onExcuse={openExcuse}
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
        />
      )}
      {dialog?.kind === 'habit' && (
        <HabitDialog
          habit={dialog.habit}
          progress={dialog.habit && calendar.monthProgress(dialog.habit.id)}
          suggestedColor={suggestedColor}
          onSave={calendar.save}
          onRemove={calendar.remove}
          onClose={closeDialog}
        />
      )}
      {excusing && (
        <ExcuseDialog
          habit={excusing.habit}
          day={excusing.day}
          excuses={calendar.excusesOf(excusing.habit.id)}
          onSave={calendar.saveExcuse}
          onRemove={calendar.removeExcuse}
          onClose={() => setExcusing(null)}
        />
      )}
    </main>
  )
}
