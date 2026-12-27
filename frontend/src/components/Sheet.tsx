import type { ReactNode } from 'react'
import styles from './Sheet.module.css'

interface SheetProps {
  /** Nome da folha para leitores de tela. */
  label: string
  busy: boolean
  title: ReactNode
  /** Botões à direita da faixa: `SheetArrow` ou a classe `text` do CSS da folha. */
  nav: ReactNode
  children: ReactNode
}

/** Folha da folhinha: faixa azul com o furo do prego, título enorme e navegação. */
export function Sheet({ label, busy, title, nav, children }: SheetProps) {
  return (
    <section className={styles.sheet} aria-label={label} aria-busy={busy}>
      <div className={styles.band}>
        <h1 className={styles.title}>{title}</h1>
        <div className={styles.nav}>{nav}</div>
      </div>
      {children}
    </section>
  )
}

interface SheetArrowProps {
  direction: 'left' | 'right'
  label: string
  /** Dica: para onde a seta vai ou, bloqueada, o motivo. */
  title: string
  disabled: boolean
  onClick: () => void
}

/** Seta da faixa, para a folha anterior ou a próxima. */
export function SheetArrow({ direction, label, title, disabled, onClick }: SheetArrowProps) {
  return (
    <button
      type="button"
      className={styles.arrow}
      title={title}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
    >
      <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
        <path
          d={direction === 'left' ? 'M10 3 5 8l5 5' : 'm6 3 5 5-5 5'}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  )
}
