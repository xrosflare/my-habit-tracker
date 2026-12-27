import { useState, type ReactNode } from 'react'
import { NavLink } from 'react-router'
import type { User } from '../api/types'
import { useApiBusy } from '../api/useApiBusy'
import { CENTRAL_URL } from '../auth/central'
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
    // Deu certo: o navegador sai daqui. Falhou: o aviso explica, e o botão volta.
    if (!(await leave())) setLeaving(false)
  }

  let leaveHint = 'Encerrar a sessão aqui, na Central e nos outros sistemas'
  if (user.dev) leaveHint = 'Encerrar a sessão e escolher outro usuário'
  if (leaving) leaveHint = 'Espere: a sessão está sendo encerrada'

  return (
    <>
      <header ref={setHeader} className={styles.header}>
        <div className={styles.brand}>
          <p className={styles.wordmark}>Hábitos</p>
          <NavLink to="/ano" className={styles.action} title="Ver quantas vezes cada hábito foi feito no ano">
            Visão do ano
          </NavLink>
        </div>
        <div className={styles.account}>
          <ThemeToggle />
          <span className={styles.userName}>{user.name}</span>
          {user.dev ? (
            <span className={styles.dev} title="Usuários de teste: a entrada não passa pela Central">
              Modo DEV
            </span>
          ) : (
            <a href={CENTRAL_URL} className={styles.action} title="Abrir o portal da Central, com os seus sistemas">
              Voltar para a Central
            </a>
          )}
          <button
            type="button"
            className={styles.action}
            title={leaveHint}
            disabled={leaving}
            onClick={() => void handleLeave()}
          >
            {leaving ? 'Saindo…' : 'Sair'}
          </button>
        </div>
        {/* A linha âmbar (atenção: esperando a API) corre na base do cabeçalho. */}
        {busy && (
          <span
            className={styles.activity}
            title="Esperando a resposta do servidor"
            aria-hidden="true"
            data-testid="atividade-da-api"
          />
        )}
      </header>
      {children}
    </>
  )
}
