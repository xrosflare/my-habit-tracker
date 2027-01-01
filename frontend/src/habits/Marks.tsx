/*
 * Os sinais de um dia que não foi feito, iguais no canto do carimbo e na visão do ano.
 * Quem usa dá o tamanho e a tinta (`fill`), e a dica num elemento em volta.
 */

interface MarkProps {
  className?: string
}

/** A pausa, de um dia justificado: dois traços em pé. */
export function PauseMark({ className }: MarkProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" data-testid="justificado">
      <path d="M6 4h4v16H6zM14 4h4v16h-4z" />
    </svg>
  )
}

/** A troca por outra atividade: uma seta que vai e outra que vem. */
export function SwapMark({ className }: MarkProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" data-testid="trocado">
      <path d="M1 5h12V1l9 6.2-9 6.2V9.4H1zM23 14.6H11v-4l-9 6.2 9 6.2v-4h12z" />
    </svg>
  )
}
