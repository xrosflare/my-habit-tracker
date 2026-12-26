import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { authApi } from '../api/client'
import type { User } from '../api/types'
import { useAuth } from '../auth/context'
import { ThemeToggle } from '../components/ThemeToggle'
import { formatMonth, formatWeekday, monthOf } from '../lib/calendar'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { useToday } from '../lib/useToday'
import { useToast } from '../toast/context'
import { failure } from '../toast/failure'
import styles from './ChooseUserPage.module.css'

/**
 * Entrada provisória, até o login único da Central: a folha do dia e os
 * usuários de desenvolvimento. Escolher um abre o calendário dele.
 */
export function ChooseUserPage() {
  const { enter } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const today = useToday()
  const [users, setUsers] = useState<User[] | 'loading' | 'error'>('loading')
  const [attempt, setAttempt] = useState(0)
  const [entering, setEntering] = useState<string | null>(null)
  useDocumentTitle()

  useEffect(() => {
    let cancelled = false
    authApi.options().then(
      ({ devUsers }) => {
        if (!cancelled) setUsers(devUsers)
      },
      () => {
        if (!cancelled) setUsers('error')
      },
    )
    return () => {
      cancelled = true
    }
  }, [attempt])

  function retry() {
    setUsers('loading')
    setAttempt((value) => value + 1)
  }

  async function choose(user: User) {
    setEntering(user.id)
    // Quem entra começa no mês atual, não na página em que o anterior parou.
    void navigate('/', { replace: true })
    try {
      await enter(user.id)
      // Deu certo: a tela seguinte já é a resposta.
    } catch (error) {
      setEntering(null)
      const content = failure('Não foi possível entrar.')(error)
      if (content && typeof content === 'object') toast.error(content.message, { description: content.description })
    }
  }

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

        <div className={styles.choice}>
          <h1 className={styles.title}>Quem vai marcar hoje?</h1>

          {users === 'loading' && <p className={styles.note}>Carregando usuários…</p>}

          {users === 'error' && (
            <div className={styles.note} role="alert">
              <p>Não foi possível carregar os usuários. Confira se a API está rodando.</p>
              <button type="button" className="button button-outline" onClick={retry}>
                Tentar de novo
              </button>
            </div>
          )}

          {Array.isArray(users) && users.length === 0 && (
            <p className={styles.note}>
              A entrada está desligada neste servidor. O login pela Central ainda não está pronto.
            </p>
          )}

          {Array.isArray(users) && users.length > 0 && (
            <ul className={styles.users}>
              {users.map((user) => (
                <li key={user.id}>
                  <button
                    type="button"
                    className={styles.user}
                    disabled={entering !== null}
                    onClick={() => void choose(user)}
                  >
                    {entering === user.id ? 'Entrando…' : user.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
    </div>
  )
}
