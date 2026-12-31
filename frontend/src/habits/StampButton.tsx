import type { ReactNode } from 'react'
import type { Habit } from '../api/types'
import { Stamp } from './Stamp'
import styles from './StampButton.module.css'

interface StampButtonProps {
  habit: Habit
  checked: boolean
  pending: boolean
  /** O dia que o clique marca, para a dica: "hoje", "em 9 de dezembro". */
  when: string
  onToggle: () => void
  /** Linha menor, abaixo do nome. */
  children?: ReactNode
}

/** Linha de um hábito: clicar carimba o dia; clicar de novo tira o carimbo. */
export function StampButton({ habit, checked, pending, when, onToggle, children }: StampButtonProps) {
  let hint = checked ? `Desmarcar “${habit.name}” ${when}` : `Marcar “${habit.name}” como feito ${when}`
  if (pending) hint = `Espere: “${habit.name}” está sendo ${checked ? 'desmarcado' : 'marcado'}`

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      className={styles.row}
      title={hint}
      disabled={pending}
      onClick={onToggle}
    >
      <span className={styles.slot}>
        <Stamp
          name={habit.name}
          color={habit.color}
          icon={habit.icon}
          filled={checked}
          mark={checked ? 'done' : undefined}
          size="lg"
        />
      </span>
      <span className={styles.text}>
        <span className={styles.name}>{habit.name}</span>
        {children && <span className={styles.detail}>{children}</span>}
      </span>
      <span className={styles.state} aria-hidden="true">
        {pending ? (checked ? 'Desmarcando…' : 'Marcando…') : checked ? 'Feito' : 'Marcar'}
      </span>
    </button>
  )
}
