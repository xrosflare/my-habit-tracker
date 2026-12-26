import { useState, type ReactNode } from 'react'
import { NavLink } from 'react-router'
import type { User } from '../api/types'
import { useApiBusy } from '../api/useApiBusy'
import { useAuth } from '../auth/context'
import { ThemeToggle } from './ThemeToggle'
import { useHeaderBottom } from './useHeaderBottom'
import styles from './AppShell.module.css'

/** Moldura de quem já entrou: cabeçalho e a página. */
export function AppShell({ user, children }: { user: User; children: ReactNode }) {
  const { leave } = useAuth()
  const busy = useApiBusy()
  const [leaving, setLeaving] = useState(false)
  // Callback ref: a medida começa quando o cabeçalho existe de fato.
  const [header, setHeader] = useState<HTMLElement | null>(null)
  useHeaderBottom(header)

  async function handleLeave() {
    setLeaving(true)
    // Deu certo: a tela troca para a escolha. Falhou: o aviso explica, e o botão volta.
    if (!(await leave())) setLeaving(false)
  }

  return (
    <>
      <header ref={setHeader} className={styles.header}>
        <div className={styles.brand}>
          <p className={styles.wordmark}>Hábitos</p>
          <NavLink to="/ano" className={styles.year}>
            Visão do ano
          </NavLink>
        </div>
        <div className={styles.account}>
          <ThemeToggle />
          <span className={styles.userName}>{user.name}</span>
          <button type="button" className={styles.leave} disabled={leaving} onClick={() => void handleLeave()}>
            {leaving ? 'Saindo…' : 'Trocar de usuário'}
          </button>
        </div>
        {/* A linha âmbar (atenção: esperando a API) corre na base do cabeçalho. */}
        {busy && <span className={styles.activity} aria-hidden="true" data-testid="atividade-da-api" />}
      </header>
      {children}
    </>
  )
}
