import type { HabitColor } from '../api/types'
import { formatMonth, formatMonthShort } from '../lib/calendar'
import { times } from '../lib/text'
import type { MonthSummary } from './yearSummary'
import styles from './YearBars.module.css'

/** Altura cheia: o maior mês possível. Igual para todos, os hábitos se comparam entre si. */
const FULL_MONTH = 31

/** Uma barra por mês, na cor do hábito, com a quantidade em cima. */
export function YearBars({ months, color }: { months: MonthSummary[]; color: HabitColor }) {
  return (
    <ol className={styles.bars} aria-label="Mês a mês" data-color={color}>
      {months.map(({ month, count }) => (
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
          </span>
        </li>
      ))}
    </ol>
  )
}
