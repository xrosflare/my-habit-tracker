import { useId } from 'react'
import type { Habit } from '../api/types'
import { formatFullDay } from '../lib/calendar'
import { times } from '../lib/text'
import { Stamp } from './Stamp'
import { YearBars } from './YearBars'
import type { YearSummary } from './yearSummary'
import styles from './HabitYear.module.css'

interface HabitYearProps {
  habit: Habit
  year: string
  summary: YearSummary
}

/** Um hábito na visão do ano: quando começou, quantas vezes foi feito e mês a mês. */
export function HabitYear({ habit, year, summary }: HabitYearProps) {
  const nameId = useId()

  return (
    <article className={styles.habit} aria-labelledby={nameId}>
      <div className={styles.about}>
        <Stamp
          name={habit.name}
          color={habit.color}
          icon={habit.icon}
          size="lg"
          title={`Carimbo de “${habit.name}” no calendário`}
        />
        <div className={styles.text}>
          <h2 id={nameId} className={styles.name}>
            {habit.name}
          </h2>
          <p className={styles.created}>Criado em {formatFullDay(summary.createdOn)}</p>
          <p className={styles.counts}>
            {times(summary.inYear)} em {year}, {summary.total} no total
          </p>
        </div>
      </div>
      <YearBars months={summary.months} color={habit.color} />
    </article>
  )
}
