import styles from './GoalBar.module.css'

interface GoalBarProps {
  goal: number
  /** Vezes feitas. */
  count: number
  /** Vezes que as justificativas cobrem, depois das feitas. */
  covered: number
}

/**
 * Um traço por vez da meta: cheio, a que foi feita; riscado, a que uma justificativa
 * cobre. Com a meta completa, acendem em verde. Quem usa escreve os números ao lado.
 */
export function GoalBar({ goal, count, covered }: GoalBarProps) {
  return (
    <span className={styles.bar} data-complete={count + covered >= goal} aria-hidden="true">
      {Array.from({ length: goal }, (_, index) => (
        <span key={index} data-on={index < count} data-excused={index >= count && index < count + covered} />
      ))}
    </span>
  )
}
