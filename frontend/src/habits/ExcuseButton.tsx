import type { Habit, HabitExcuse } from '../api/types'
import { formatPeriod } from './excuses'
import styles from './HabitLine.module.css'

interface ExcuseButtonProps {
  habit: Habit
  /** A justificativa do dia, se já houver. */
  excuse: HabitExcuse | null
  /** O dia que o clique justifica, para a dica: "hoje", "em 9 de dezembro". */
  when: string
  onClick: () => void
}

/** "Justificar" ou, com o dia já justificado, "Justificado", que abre a justificativa. */
export function ExcuseButton({ habit, excuse, when, onClick }: ExcuseButtonProps) {
  return (
    <button
      type="button"
      className={styles.action}
      data-on={excuse !== null}
      title={
        excuse
          ? `“${habit.name}” está justificado ${when}: ${formatPeriod(excuse)}. Abra para ver ou mudar`
          : `Justificar “${habit.name}” ${when}, sem perder a meta`
      }
      onClick={onClick}
    >
      {excuse ? 'Justificado' : 'Justificar'} <span className="visually-hidden">{habit.name}</span>
    </button>
  )
}
