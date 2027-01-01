import { useId } from 'react'
import type { HabitIcon } from '../api/types'
import { useAuth } from '../auth/context'
import { formatMonth, monthOf } from '../lib/calendar'
import { cheerFor, closing, GREETINGS, KEPT, PAUSED, SWAPPED } from './cheers'
import { GoalBar } from './GoalBar'
import { monthGoal, type MonthGoal, type MonthProgress } from './monthGoal'
import styles from './MonthCheer.module.css'

interface MonthCheerProps {
  progress: MonthProgress
  /** A meta e a imagem marcadas na janela, mesmo antes de salvar. */
  weeklyGoal: number
  icon: HabitIcon | null
}

/** A saudação e a frase: as da faixa, a não ser que uma justificativa mude a conversa. */
function wordsFor({ tier, covered }: MonthGoal, { excusedToday, swappedToday }: MonthProgress, icon: HabitIcon | null) {
  if (tier === 'done' && covered > 0) return KEPT
  if (tier !== 'done' && excusedToday) return swappedToday ? SWAPPED : PAUSED
  return { greeting: GREETINGS[tier], cheer: cheerFor(icon, tier) }
}

/** O contador do mês diante da meta, com uma saudação para cada faixa dela. */
export function MonthCheer({ progress, weeklyGoal, icon }: MonthCheerProps) {
  const { state } = useAuth()
  const titleId = useId()
  const goal = monthGoal(weeklyGoal, progress)
  const { greeting, cheer } = wordsFor(goal, progress, icon)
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
          {goal.covered > 0 && `, mais ${goal.covered} ${goal.covered === 1 ? 'justificada' : 'justificadas'}`}
        </span>{' '}
        <span className={styles.percent}>{goal.percent}%</span>
      </p>
      {/* Um traço por vez da meta, como na semana. */}
      <span className={styles.bar}>
        <GoalBar goal={goal.target} count={count} covered={goal.covered} />
      </span>
      <h3 id={titleId} className={styles.greeting}>
        {greeting}
        {person}!
      </h3>
      <p>{cheer}</p>
      <p className={styles.closing}>{closing(goal, count, month)}</p>
    </section>
  )
}
