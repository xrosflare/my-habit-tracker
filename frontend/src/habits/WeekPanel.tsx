import type { Habit, HabitExcuse } from '../api/types'
import { addDays, formatMonth, formatRange, monthOf, weekOf } from '../lib/calendar'
import { ExcuseButton } from './ExcuseButton'
import { GoalBar } from './GoalBar'
import line from './HabitLine.module.css'
import { StampButton } from './StampButton'
import { recordAfter, weeksInRow } from './streak'
import { SwapButton } from './SwapButton'
import type { HabitCalendar } from './useHabitCalendar'
import styles from './WeekPanel.module.css'

interface WeekPanelProps {
  habits: Habit[]
  /** Há hábitos arquivados: sem nenhum ativo, o painel diz onde eles estão. */
  hasArchived: boolean
  today: string
  calendar: HabitCalendar
  onNew: () => void
  onEdit: (habit: Habit) => void
  onExcuse: (habit: Habit, day: string) => void
  onSwap: (habit: Habit, excuse: HabitExcuse, day: string) => void
}

/** A semana de hoje: quanto falta para a meta de cada hábito, as vezes no mês, a sequência de semanas e o carimbo de hoje. */
export function WeekPanel({
  habits,
  hasArchived,
  today,
  calendar,
  onNew,
  onEdit,
  onExcuse,
  onSwap,
}: WeekPanelProps) {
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
          {hasArchived
            ? 'Seus hábitos estão arquivados. Reative um na Visão do ano ou cadastre outro.'
            : 'Nenhum hábito ainda. Cadastre o primeiro e diga quantas vezes por semana pretende fazer.'}
        </p>
      ) : (
        <>
          <p className={styles.hint}>Clique no hábito para marcar hoje. Para outro dia, use o calendário.</p>
          <ul className={styles.list}>
            {habits.map((habit) => {
              const checked = calendar.isChecked(habit.id, today)
              // Com hoje já feito, o que se justifica é de amanhã em diante.
              const excusable = checked ? addDays(today, 1) : today
              const excused = calendar.excusedCount(habit.id, today)
              const swaps = calendar.swapCount(habit.id, today)
              const { current, best } = calendar.streak(habit.id)
              const excuseToday = checked ? null : calendar.excuseOn(habit.id, today)
              return (
                <li key={habit.id} className={`${styles.item} ${styles.line} ${line.line}`}>
                  <StampButton
                    habit={habit}
                    checked={checked}
                    pending={calendar.isPending(habit.id, today)}
                    when="hoje"
                    onToggle={() => void calendar.toggle(habit, today)}
                  >
                    <Progress
                      count={calendar.weekCount(habit.id, today)}
                      covered={calendar.weekCovered(habit, today)}
                      goal={habit.weeklyGoal}
                    />
                    <Tally count={calendar.monthCount(habit.id, today)}>
                      {(count) => `${count === 1 ? 'vez' : 'vezes'} em ${formatMonth(monthOf(today))}`}
                    </Tally>
                    {current > 0 && (
                      <Tally count={current}>
                        {(count) => `${weeksInRow(count)}${recordAfter({ current: count, best })}`}
                      </Tally>
                    )}
                    {excused > 0 && (
                      <Tally count={excused}>
                        {(count) => (count === 1 ? 'dia justificado' : 'dias justificados')}
                      </Tally>
                    )}
                    {swaps > 0 && <Tally count={swaps}>{(count) => (count === 1 ? 'troca' : 'trocas')}</Tally>}
                  </StampButton>
                  {excuseToday && (
                    <SwapButton
                      habit={habit}
                      swap={calendar.swapOn(habit.id, today)}
                      when="hoje"
                      onClick={() => onSwap(habit, excuseToday, today)}
                    />
                  )}
                  <div className={line.actions}>
                    <button
                      type="button"
                      className={line.action}
                      title={`Mudar ou excluir “${habit.name}”`}
                      onClick={() => onEdit(habit)}
                    >
                      Editar <span className="visually-hidden">{habit.name}</span>
                    </button>
                    <ExcuseButton
                      habit={habit}
                      excuse={calendar.excuseOn(habit.id, excusable)}
                      when={checked ? 'amanhã' : 'hoje'}
                      onClick={() => onExcuse(habit, excusable)}
                    />
                  </div>
                </li>
              )
            })}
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

/** A semana diante da meta: batida com as vezes feitas, ou mantida com a ajuda das justificativas. */
function Progress({ count, covered, goal }: { count: number; covered: number; goal: number }) {
  const reached = count >= goal
  const kept = !reached && count + covered >= goal
  return (
    <span className={styles.progress} data-reached={reached} data-kept={kept}>
      <GoalBar goal={goal} count={count} covered={covered} />
      <span className={styles.count}>
        {count} de {goal}
        {reached && ', meta batida'}
        {kept && ', meta mantida'}
        {!kept && covered > 0 && `, mais ${covered} ${covered === 1 ? 'justificada' : 'justificadas'}`}
      </span>
    </span>
  )
}

/** Uma contagem do hábito. O número é grande, como o de um dia da folhinha. */
function Tally({ count, children }: { count: number; children: (count: number) => string }) {
  return (
    <span className={styles.tally}>
      <span className={styles.tallyNumber}>{count}</span> {children(count)}
    </span>
  )
}
