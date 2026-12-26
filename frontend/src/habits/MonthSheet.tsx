import type { Habit } from '../api/types'
import {
  addMonths,
  daysIn,
  FIRST_MONTH,
  formatDay,
  formatMonth,
  formatWeekday,
  monthOf,
  monthRange,
  weekdayOf,
} from '../lib/calendar'
import { Stamp } from './Stamp'
import type { HabitCalendar } from './useHabitCalendar'
import styles from './MonthSheet.module.css'

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

/** Mais que isso não cabe no dia: o resto vira "+2". */
const MAX_STAMPS = 6

interface MonthSheetProps {
  month: string
  today: string
  calendar: HabitCalendar
  onChangeMonth: (month: string) => void
  onOpenDay: (day: string) => void
}

/** A folha do mês: cada dia mostra os carimbos dos hábitos feitos e abre a lista para marcar. */
export function MonthSheet({ month, today, calendar, onChangeMonth, onOpenDay }: MonthSheetProps) {
  const days = daysIn(monthRange(month))
  const ready = calendar.status === 'ready'
  const isCurrent = month === monthOf(today)
  const title = `${formatMonth(month)} de ${month.slice(0, 4)}`

  return (
    <section className={styles.sheet} aria-label={`Calendário de ${title}`} aria-busy={calendar.status === 'loading'}>
      <div className={styles.band}>
        <h1 className={styles.month}>
          {formatMonth(month)} <span className={styles.year}>{month.slice(0, 4)}</span>
        </h1>
        <div className={styles.nav}>
          {!isCurrent && (
            <button type="button" className={styles.navText} onClick={() => onChangeMonth(monthOf(today))}>
              Mês atual
            </button>
          )}
          <button
            type="button"
            className={styles.navIcon}
            aria-label="Mês anterior"
            disabled={month === FIRST_MONTH}
            onClick={() => onChangeMonth(addMonths(month, -1))}
          >
            <Chevron direction="left" />
          </button>
          <button
            type="button"
            className={styles.navIcon}
            aria-label="Próximo mês"
            disabled={isCurrent}
            onClick={() => onChangeMonth(addMonths(month, 1))}
          >
            <Chevron direction="right" />
          </button>
        </div>
      </div>

      <div className={styles.weekdays} aria-hidden="true">
        {WEEKDAYS.map((name) => (
          <span key={name}>{name}</span>
        ))}
      </div>

      {/* key: o mês novo cai como uma folha nova. */}
      <ol key={month} className={styles.days}>
        <Blanks count={weekdayOf(days[0])} />
        {days.map((day) => (
          <li key={day}>
            <Day
              day={day}
              isToday={day === today}
              disabled={!ready || day > today}
              done={(calendar.habits ?? []).filter((habit) => calendar.isChecked(habit.id, day))}
              onOpen={() => onOpenDay(day)}
            />
          </li>
        ))}
        <Blanks count={6 - weekdayOf(days[days.length - 1])} />
      </ol>
    </section>
  )
}

/** Espaços antes do dia 1 e depois do último, para as linhas irem de ponta a ponta. */
function Blanks({ count }: { count: number }) {
  return Array.from({ length: count }, (_, index) => <li key={index} aria-hidden="true" />)
}

interface DayProps {
  day: string
  isToday: boolean
  disabled: boolean
  done: Habit[]
  onOpen: () => void
}

function Day({ day, isToday, disabled, done, onOpen }: DayProps) {
  const shown = done.length > MAX_STAMPS ? done.slice(0, MAX_STAMPS - 1) : done
  const summary = done.length > 0 ? `Feito: ${done.map((habit) => habit.name).join(', ')}` : 'Nada marcado'

  return (
    <button
      type="button"
      className={styles.day}
      disabled={disabled}
      aria-current={isToday ? 'date' : undefined}
      aria-label={`${formatDay(day)}, ${formatWeekday(day)}. ${summary}`}
      onClick={onOpen}
    >
      <span className={styles.number}>
        {Number(day.slice(8))}
        {isToday && <PenCircle />}
      </span>
      {done.length > 0 && (
        <span className={styles.stamps}>
          {shown.map((habit) => (
            <Stamp key={habit.id} name={habit.name} color={habit.color} />
          ))}
          {shown.length < done.length && <span className={styles.more}>+{done.length - shown.length}</span>}
        </span>
      )}
    </button>
  )
}

/** Hoje, circulado à caneta como numa folhinha de parede. */
function PenCircle() {
  return (
    <svg className={styles.pen} viewBox="0 0 60 48" aria-hidden="true">
      <path
        d="M41 5C27 1 7 6 4 21c-3 15 15 23 30 22 14-1 23-10 22-21C55 9 40 3 22 7"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.75"
        strokeLinecap="round"
      />
    </svg>
  )
}

function Chevron({ direction }: { direction: 'left' | 'right' }) {
  return (
    <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
      <path
        d={direction === 'left' ? 'M10 3 5 8l5 5' : 'm6 3 5 5-5 5'}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
