import type { ReactNode } from 'react'
import { formatMonth, formatWeekday, monthOf } from '../lib/calendar'
import { useToday } from '../lib/useToday'
import styles from './DayLeaf.module.css'
import { ThemeToggle } from './ThemeToggle'

interface DayLeafProps {
  title: string
  /** Luz de status antes do título: verde deu certo, âmbar pede atenção, vermelho deu errado. */
  lamp: 'ok' | 'attention' | 'danger'
  /** O que aconteceu e o que fazer agora. */
  children: ReactNode
}

const LAMP_HINTS = {
  ok: 'Luz verde: deu certo',
  attention: 'Luz âmbar: atenção',
  danger: 'Luz vermelha: algo deu errado',
}

/** Tela de quem está fora do app: a folha do dia, de arrancar, e um recado. */
export function DayLeaf({ title, lamp, children }: DayLeafProps) {
  const today = useToday()

  return (
    <div className={styles.page}>
      <div className={styles.theme}>
        <ThemeToggle />
      </div>
      <main className={styles.main}>
        <div className={styles.leaf} aria-hidden="true">
          <span className={styles.leafMonth}>{formatMonth(monthOf(today))}</span>
          <span className={styles.leafDay}>{Number(today.slice(8))}</span>
          <span className={styles.leafWeekday}>{formatWeekday(today)}</span>
        </div>

        <div className={styles.message}>
          <h1 className={styles.title}>
            <span className={styles.lamp} data-lamp={lamp} title={LAMP_HINTS[lamp]} aria-hidden="true" />
            {title}
          </h1>
          {children}
        </div>
      </main>
    </div>
  )
}
