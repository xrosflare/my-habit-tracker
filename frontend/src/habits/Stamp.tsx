import type { HabitColor, HabitIcon } from '../api/types'
import { initialOf } from '../lib/text'
import { HABIT_ICON_ART } from './habitIcons'
import styles from './Stamp.module.css'

interface StampProps {
  name: string
  color: HabitColor
  icon: HabitIcon | null
  /** `false`: só o contorno tracejado, o lugar onde o carimbo vai. */
  filled?: boolean
  /** O sinal no canto: feito (traço verde), justificado (pausa) ou trocado por outra atividade (setas). */
  mark?: 'done' | 'excused' | 'swapped'
  size?: 'sm' | 'lg'
  /** Dica; sem ela, vale a do botão em volta. */
  title?: string
}

/**
 * O carimbo do hábito: círculo na cor dele com a imagem escolhida ou, sem ela,
 * a inicial, para que dois hábitos não dependam só da cor. É decorativo: quem
 * usa escreve o nome.
 */
export function Stamp({ name, color, icon, filled = true, mark, size = 'sm', title }: StampProps) {
  const Art = icon && HABIT_ICON_ART[icon].Art

  return (
    <span
      className={styles.stamp}
      data-color={color}
      data-icon={icon ?? undefined}
      data-size={size}
      data-filled={filled}
      title={title}
      aria-hidden="true"
    >
      {Art ? <Art className={styles.art} strokeWidth={2.25} /> : initialOf(name)}
      {mark === 'done' && <DoneMark />}
      {mark === 'excused' && <PauseMark />}
      {mark === 'swapped' && <SwapMark />}
    </span>
  )
}

/** O "done": um traço só, curvo, que nasce grosso e termina em ponta. */
function DoneMark() {
  return (
    <svg className={styles.done} viewBox="0 0 24 24" data-testid="feito">
      <path d="M1.8 11.2c.6 5.6 2.9 9.6 6 9.6 4 0 9.6-6.9 14.8-17.6C16.8 10.6 11.9 14.8 9.2 14.8c-2.2 0-3.2-1.5-3.5-4.6z" />
    </svg>
  )
}

/** A pausa: dois traços em pé, na mesma tinta do hábito. */
function PauseMark() {
  return (
    <svg className={styles.paused} viewBox="0 0 24 24" data-testid="justificado">
      <path d="M6 4h4v16H6zM14 4h4v16h-4z" />
    </svg>
  )
}

/** A troca: uma seta que vai e outra que vem. */
function SwapMark() {
  return (
    <svg className={styles.paused} viewBox="0 0 24 24" data-testid="trocado">
      <path d="M1 5h12V1l9 6.2-9 6.2V9.4H1zM23 14.6H11v-4l-9 6.2 9 6.2v-4h12z" />
    </svg>
  )
}
