import type { Habit, HabitExcuse } from '../api/types'
import { Dialog } from '../components/Dialog'
import { formatDay, formatWeekday } from '../lib/calendar'
import { capitalize } from '../lib/text'
import { describeDone } from './doneCount'
import { ExcuseButton } from './ExcuseButton'
import { goalOn } from './goals'
import line from './HabitLine.module.css'
import { StampButton } from './StampButton'
import { SwapButton } from './SwapButton'
import type { HabitCalendar } from './useHabitCalendar'
import styles from './HabitDialogs.module.css'

interface DayDialogProps {
  day: string
  habits: Habit[]
  calendar: HabitCalendar
  onClose: () => void
  onNew: () => void
  onExcuse: (habit: Habit, day: string) => void
  onSwap: (habit: Habit, excuse: HabitExcuse, day: string) => void
}

/** A lista de hábitos de um dia, para marcar o que foi feito ou justificar o que não deu. */
export function DayDialog({ day, habits, calendar, onClose, onNew, onExcuse, onSwap }: DayDialogProps) {
  return (
    <Dialog title={`${capitalize(formatWeekday(day))}, ${formatDay(day)}`} onClose={onClose}>
      {(close) => (
        <>
          {habits.length === 0 ? (
            <p className={styles.body}>Cadastre um hábito para começar a marcar os dias.</p>
          ) : (
            <ul className={styles.habits}>
              {habits.map((habit) => {
                const count = calendar.doneCount(habit.id, day)
                const checked = calendar.isChecked(habit.id, day)
                const excuse = calendar.excuseOn(habit.id, day)
                return (
                  <li key={habit.id} className={line.line}>
                    <StampButton
                      habit={habit}
                      checked={checked}
                      pending={calendar.isPending(habit.id, day)}
                      when={`em ${formatDay(day)}`}
                      onToggle={() => void calendar.toggle(habit, day)}
                    >
                      <span className={styles.line}>
                        {calendar.weekCount(habit.id, day)} de {goalOn(habit, day)} na semana
                      </span>
                      {/* O mesmo que a dica do carimbo no calendário, para quem não usa mouse. */}
                      {count && <span className={styles.line}>{describeDone(count, day)}</span>}
                      {excuse && !checked && <span className={styles.line}>Justificado: {excuse.reason}</span>}
                    </StampButton>
                    {excuse && !checked && (
                      <SwapButton
                        habit={habit}
                        swap={calendar.swapOn(habit.id, day)}
                        when={`em ${formatDay(day)}`}
                        onClick={() => onSwap(habit, excuse, day)}
                      />
                    )}
                    {/* Dia feito não precisa de justificativa; se já houver uma, dá para mudá-la. */}
                    {(excuse || !checked) && (
                      <div className={line.actions}>
                        <ExcuseButton
                          habit={habit}
                          excuse={excuse}
                          when={`em ${formatDay(day)}`}
                          onClick={() => onExcuse(habit, day)}
                        />
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
          <div className={styles.footer}>
            {habits.length === 0 && (
              <button
                type="button"
                className="button button-primary"
                title="Cadastrar o seu primeiro hábito"
                onClick={onNew}
              >
                Novo hábito
              </button>
            )}
            <button
              type="button"
              className="button button-outline"
              title="Voltar ao calendário. As marcas são salvas na hora"
              onClick={close}
            >
              Fechar
            </button>
          </div>
        </>
      )}
    </Dialog>
  )
}
