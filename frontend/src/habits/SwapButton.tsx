import type { Habit } from '../api/types'
import styles from './HabitLine.module.css'

interface SwapButtonProps {
  habit: Habit
  /** O que foi feito no lugar; `null` se a pessoa ainda não disse. */
  swap: string | null
  /** O dia da troca, para a dica: "hoje", "em 9 de dezembro". */
  when: string
  onClick: () => void
}

/** Num dia justificado, pergunta pela troca ou mostra a que já foi dita. */
export function SwapButton({ habit, swap, when, onClick }: SwapButtonProps) {
  return (
    <button
      type="button"
      className={`${styles.action} ${styles.swap}`}
      data-on={swap !== null}
      title={`${swap ? 'Ver ou mudar' : 'Dizer'} o que você fez no lugar de “${habit.name}” ${when}`}
      onClick={onClick}
    >
      {swap ? `Trocado por ${swap}` : 'Trocou por algo?'} <span className="visually-hidden">{habit.name}</span>
    </button>
  )
}
