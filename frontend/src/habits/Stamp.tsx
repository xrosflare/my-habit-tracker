import type { HabitColor } from '../api/types'
import { initialOf } from '../lib/text'
import styles from './Stamp.module.css'

interface StampProps {
  name: string
  color: HabitColor
  /** `false`: só o contorno tracejado, o lugar onde o carimbo vai. */
  filled?: boolean
  size?: 'sm' | 'lg'
}

/**
 * O carimbo do hábito: círculo na cor dele com a inicial, para que dois
 * hábitos não dependam só da cor. É decorativo: quem usa escreve o nome.
 */
export function Stamp({ name, color, filled = true, size = 'sm' }: StampProps) {
  return (
    <span className={styles.stamp} data-color={color} data-size={size} data-filled={filled} aria-hidden="true">
      {initialOf(name)}
    </span>
  )
}
