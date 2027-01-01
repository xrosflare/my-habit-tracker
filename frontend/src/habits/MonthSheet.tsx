import type { Habit, HabitExcuse } from '../api/types'
import { Sheet, SheetArrow } from '../components/Sheet'
import sheet from '../components/Sheet.module.css'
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
import { describeDone, type DoneCount } from './doneCount'
import { Stamp } from './Stamp'
import type { HabitCalendar } from './useHabitCalendar'
import styles from './MonthSheet.module.css'

/** "dezembro de 2026". */
const fullMonth = (month: string) => `${formatMonth(month)} de ${month.slice(0, 4)}`

/** O que falta para abrir um dia, enquanto o mês não está pronto. */
const NOT_READY = { loading: 'carregando…', error: 'não carregou', ready: null }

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

/** A folha do mês: cada dia mostra os carimbos dos hábitos feitos e justificados e abre a lista para marcar. */
export function MonthSheet({ month, today, calendar, onChangeMonth, onOpenDay }: MonthSheetProps) {
  const days = daysIn(monthRange(month))
  const isCurrent = month === monthOf(today)
  const previous = addMonths(month, -1)
  const next = addMonths(month, 1)

  function excusedOn(day: string): ExcusedHabit[] {
    // Sem as marcas do mês, um dia feito passaria por justificado.
    if (calendar.status !== 'ready') return []
    return (calendar.habits ?? []).flatMap((habit) => {
      const excuse = calendar.isChecked(habit.id, day) ? null : calendar.excuseOn(habit.id, day)
      return excuse ? [{ habit, excuse, swap: calendar.swapOn(habit.id, day) }] : []
    })
  }

  return (
    <Sheet
      label={`Calendário de ${fullMonth(month)}`}
      busy={calendar.status === 'loading'}
      title={
        <>
          {formatMonth(month)} <span className={styles.year}>{month.slice(0, 4)}</span>
        </>
      }
      nav={
        <>
          {!isCurrent && (
            <button
              type="button"
              className={sheet.text}
              title={`Voltar para ${fullMonth(monthOf(today))}`}
              onClick={() => onChangeMonth(monthOf(today))}
            >
              Mês atual
            </button>
          )}
          <SheetArrow
            direction="left"
            label="Mês anterior"
            title={month === FIRST_MONTH ? 'O calendário começa neste mês' : `Ver ${fullMonth(previous)}`}
            disabled={month === FIRST_MONTH}
            onClick={() => onChangeMonth(previous)}
          />
          <SheetArrow
            direction="right"
            label="Próximo mês"
            title={isCurrent ? 'Este é o mês atual: o próximo ainda não chegou' : `Ver ${fullMonth(next)}`}
            disabled={isCurrent}
            onClick={() => onChangeMonth(next)}
          />
        </>
      }
    >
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
              blocked={day > today ? 'ainda não chegou' : NOT_READY[calendar.status]}
              done={(calendar.habits ?? [])
                .filter((habit) => calendar.isChecked(habit.id, day))
                .map((habit) => ({ habit, count: calendar.doneCount(habit.id, day) }))}
              excused={excusedOn(day)}
              onOpen={() => onOpenDay(day)}
            />
          </li>
        ))}
        <Blanks count={6 - weekdayOf(days[days.length - 1])} />
      </ol>
    </Sheet>
  )
}

/** Espaços antes do dia 1 e depois do último, para as linhas irem de ponta a ponta. */
function Blanks({ count }: { count: number }) {
  return Array.from({ length: count }, (_, index) => <li key={index} aria-hidden="true" />)
}

interface DoneHabit {
  habit: Habit
  /** Qual vez foi aquela; `null` enquanto o mês não carregou. */
  count: DoneCount | null
}

interface ExcusedHabit {
  habit: Habit
  excuse: HabitExcuse
  /** O que foi feito no lugar, se foi algo. */
  swap: string | null
}

interface DayProps {
  day: string
  isToday: boolean
  /** Por que o dia não abre; `null` se abre. */
  blocked: string | null
  done: DoneHabit[]
  excused: ExcusedHabit[]
  onOpen: () => void
}

function Day({ day, isToday, blocked, done, excused, onOpen }: DayProps) {
  // Os feitos vêm primeiro: no aperto, são os que ficam à vista.
  const total = done.length + excused.length
  const room = total > MAX_STAMPS ? MAX_STAMPS - 1 : total
  const shownDone = done.slice(0, room)
  const shownExcused = excused.slice(0, room - shownDone.length)
  const hiddenDone = done.slice(shownDone.length)
  const hiddenExcused = excused.slice(shownExcused.length)
  const names = (items: { habit: Habit }[]) => items.map(({ habit }) => habit.name).join(', ')
  const paused = excused.filter(({ swap }) => swap === null)
  const swapped = excused.filter(({ swap }) => swap !== null)
  const summary = [
    done.length > 0 && `Feito: ${names(done)}`,
    paused.length > 0 && `Justificado: ${names(paused)}`,
    swapped.length > 0 && `Trocado: ${swapped.map(({ habit, swap }) => `${habit.name} por ${swap}`).join(', ')}`,
  ].filter(Boolean)

  return (
    <button
      type="button"
      className={styles.day}
      title={`${isToday ? 'Hoje, ' : ''}${formatDay(day)}: ${blocked ?? 'abrir para marcar os hábitos'}`}
      disabled={blocked !== null}
      aria-current={isToday ? 'date' : undefined}
      aria-label={`${formatDay(day)}, ${formatWeekday(day)}. ${summary.join('. ') || 'Nada marcado'}`}
      onClick={onOpen}
    >
      <span className={styles.number}>
        {Number(day.slice(8))}
        {isToday && <PenCircle />}
      </span>
      {total > 0 && (
        <span className={styles.stamps}>
          {shownDone.map(({ habit, count }) => (
            <Stamp
              key={habit.id}
              name={habit.name}
              color={habit.color}
              icon={habit.icon}
              mark="done"
              title={
                count
                  ? `“${habit.name}”, ${formatDay(day)}: ${describeDone(count, day)}`
                  : `“${habit.name}” feito em ${formatDay(day)}`
              }
            />
          ))}
          {shownExcused.map(({ habit, excuse, swap }) => (
            <Stamp
              key={habit.id}
              name={habit.name}
              color={habit.color}
              icon={habit.icon}
              filled={false}
              mark={swap ? 'swapped' : 'excused'}
              title={`“${habit.name}”, ${formatDay(day)}: ${swap ? `trocado por ${swap}` : 'justificado'}. ${excuse.reason}`}
            />
          ))}
          {total > room && (
            <span
              className={styles.more}
              title={[
                hiddenDone.length > 0 &&
                  `Feitos também: ${hiddenDone
                    .map(({ habit, count }) => `“${habit.name}”${count ? ` (${describeDone(count, day)})` : ''}`)
                    .join(', ')}`,
                hiddenExcused.length > 0 &&
                  `Justificados${hiddenDone.length > 0 ? '' : ' também'}: ${hiddenExcused
                    .map(({ habit, swap }) => `“${habit.name}”${swap ? ` (trocado por ${swap})` : ''}`)
                    .join(', ')}`,
              ]
                .filter(Boolean)
                .join('. ')}
            >
              +{total - room}
            </span>
          )}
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
