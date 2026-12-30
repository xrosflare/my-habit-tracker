import type { Habit } from '../api/types'
import { formatMonth, formatRange, monthOf, weekOf } from '../lib/calendar'
import { StampButton } from './StampButton'
import type { HabitCalendar } from './useHabitCalendar'
import styles from './WeekPanel.module.css'

interface WeekPanelProps {
  habits: Habit[]
  today: string
  calendar: HabitCalendar
  onNew: () => void
  onEdit: (habit: Habit) => void
}

/** A semana de hoje: quanto falta para a meta de cada hábito, quantas vezes ele foi feito no mês, e o carimbo de hoje. */
export function WeekPanel({ habits, today, calendar, onNew, onEdit }: WeekPanelProps) {
  return (
    <section className={styles.panel} aria-labelledby="semana">
      <div className={styles.heading}>
        <h2 id="semana" className={styles.title}>
          Esta semana
        </h2>
        <p className={styles.range}>{formatRange(weekOf(today))}</p>
      </div>

      {habits.length === 0 ? (
        <p className={styles.empty}>
          Nenhum hábito ainda. Cadastre o primeiro e diga quantas vezes por semana pretende fazer.
        </p>
      ) : (
        <>
          <p className={styles.hint}>Clique no hábito para marcar hoje. Para outro dia, use o calendário.</p>
          <ul className={styles.list}>
            {habits.map((habit) => (
              <li key={habit.id} className={styles.item}>
                <div className={styles.line}>
                  <StampButton
                    habit={habit}
                    checked={calendar.isChecked(habit.id, today)}
                    pending={calendar.isPending(habit.id, today)}
                    when="hoje"
                    onToggle={() => void calendar.toggle(habit, today)}
                  >
                    <Progress count={calendar.weekCount(habit.id, today)} goal={habit.weeklyGoal} />
                    <MonthTally count={calendar.monthCount(habit.id, today)} month={monthOf(today)} />
                  </StampButton>
                  <button
                    type="button"
                    className={styles.edit}
                    title={`Mudar ou excluir “${habit.name}”`}
                    onClick={() => onEdit(habit)}
                  >
                    Editar <span className="visually-hidden">{habit.name}</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <button
        type="button"
        className="button button-primary"
        title="Cadastrar um hábito e a meta dele por semana"
        onClick={onNew}
      >
        Novo hábito
      </button>
    </section>
  )
}

/** Um traço por vez da meta. Com a meta batida, todos acendem em verde. */
function Progress({ count, goal }: { count: number; goal: number }) {
  const reached = count >= goal
  return (
    <span className={styles.progress} data-reached={reached}>
      <span className={styles.bar} aria-hidden="true">
        {Array.from({ length: goal }, (_, index) => (
          <span key={index} data-on={index < count} />
        ))}
      </span>
      <span className={styles.count}>
        {count} de {goal}
        {reached && ', meta batida'}
      </span>
    </span>
  )
}

/** Quantas vezes no mês corrente. O número é grande, como o de um dia da folhinha. */
function MonthTally({ count, month }: { count: number; month: string }) {
  return (
    <span className={styles.tally}>
      <span className={styles.tallyNumber}>{count}</span> {count === 1 ? 'vez' : 'vezes'} em {formatMonth(month)}
    </span>
  )
}
