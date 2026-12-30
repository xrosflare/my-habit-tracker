import { useId } from 'react'
import type { HabitIcon } from '../api/types'
import { useAuth } from '../auth/context'
import { formatMonth, monthOf } from '../lib/calendar'
import { cheerFor, closing, GREETINGS } from './cheers'
import { monthGoal, type MonthProgress } from './monthGoal'
import styles from './MonthCheer.module.css'

interface MonthCheerProps {
  progress: MonthProgress
  /** A meta e a imagem marcadas na janela, mesmo antes de salvar. */
  weeklyGoal: number
  icon: HabitIcon | null
}

/** O contador do mês diante da meta, com uma saudação para cada faixa dela. */
export function MonthCheer({ progress, weeklyGoal, icon }: MonthCheerProps) {
  const { state } = useAuth()
  const titleId = useId()
  const goal = monthGoal(weeklyGoal, progress)
  const { count, from } = progress
  const month = monthOf(progress.today)
  const firstDay = Number(from.slice(8))
  const person = state.status === 'authenticated' ? `, ${state.user.name.split(' ')[0]}` : ''

  return (
    <section className={styles.cheer} data-tier={goal.tier} aria-labelledby={titleId}>
      <p className={styles.numbers}>
        <span>
          <span className={styles.count}>{count}</span> de {goal.target} {goal.target === 1 ? 'vez' : 'vezes'} em{' '}
          {formatMonth(month)}
          {firstDay > 1 && `, desde o dia ${firstDay}`}
        </span>{' '}
        <span className={styles.percent}>{goal.percent}%</span>
      </p>
      {/* Um traço por vez da meta, como na semana. */}
      <span className={styles.bar} aria-hidden="true">
        {Array.from({ length: goal.target }, (_, index) => (
          <span key={index} data-on={index < count} />
        ))}
      </span>
      <h3 id={titleId} className={styles.greeting}>
        {GREETINGS[goal.tier]}
        {person}!
      </h3>
      <p>{cheerFor(icon, goal.tier)}</p>
      <p className={styles.closing}>{closing(goal, count, month)}</p>
    </section>
  )
}
