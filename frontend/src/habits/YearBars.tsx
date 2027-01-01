import type { Habit } from '../api/types'
import { formatMonth, formatMonthShort } from '../lib/calendar'
import { times } from '../lib/text'
import { describeExcused } from './excuses'
import { PauseMark, SwapMark } from './Marks'
import type { MonthSummary } from './yearSummary'
import styles from './YearBars.module.css'

/** Altura cheia: o maior mês possível. Igual para todos, os hábitos se comparam entre si. */
const FULL_MONTH = 31

/**
 * Uma barra por mês, na cor do hábito, com a quantidade em cima. Embaixo, os dias
 * justificados e as trocas: um mês parado por um motivo não passa por um mês fraco.
 */
export function YearBars({ habit, months }: { habit: Habit; months: MonthSummary[] }) {
  return (
    <ol className={styles.bars} aria-label="Mês a mês" data-color={habit.color}>
      {months.map(({ month, count, excused, swapped }) => (
        <li key={month} className={styles.month} data-empty={count === null}>
          <span className={styles.plot} aria-hidden="true">
            <span className={styles.count}>{count}</span>
            <span className={styles.bar} style={{ height: `${((count ?? 0) / FULL_MONTH) * 100}%` }} />
          </span>
          <span className={styles.label} aria-hidden="true">
            {formatMonthShort(month).charAt(0)}
            <span className={styles.rest}>{formatMonthShort(month).slice(1)}</span>
          </span>
          <span className="visually-hidden">
            {formatMonth(month)}: {count === null ? 'sem registro' : times(count)}
            {excused > 0 && `, ${describeExcused(excused, swapped)}`}
          </span>
          {excused > 0 && (
            <span
              className={styles.signs}
              title={`“${habit.name}” em ${formatMonth(month)}: ${describeExcused(excused, swapped)}`}
              aria-hidden="true"
            >
              <span className={styles.sign}>
                <PauseMark /> {excused}
              </span>
              {swapped > 0 && (
                <span className={styles.sign}>
                  <SwapMark /> {swapped}
                </span>
              )}
            </span>
          )}
        </li>
      ))}
    </ol>
  )
}
