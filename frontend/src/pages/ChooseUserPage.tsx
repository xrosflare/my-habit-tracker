import { useEffect, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { ApiError, devApi } from '../api/client'
import type { User } from '../api/types'
import { DayLeaf } from '../components/DayLeaf'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { useToast } from '../toast/context'
import { failure } from '../toast/failure'
import styles from './ChooseUserPage.module.css'

type Users = User[] | 'loading' | 'error' | 'none'

/** Só um caminho deste site vale como volta: o parâmetro vem do endereço. */
const sitePath = (path: string | null) => (path && /^\/(?![/\\])[\x21-\x7e]*$/.test(path) ? path : '/')

/**
 * `/entrar?voltar=`: a entrada do modo DEV (`APP_ENV=DEV` na API), no lugar do
 * login da Central. Em PROD a API não tem esta lista, e a página leva ao app.
 */
export function ChooseUserPage() {
  useDocumentTitle('Escolher usuário')
  const navigate = useNavigate()
  const toast = useToast()
  const [params] = useSearchParams()
  const [users, setUsers] = useState<Users>('loading')
  const [attempt, setAttempt] = useState(0)
  const [entering, setEntering] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    devApi.users().then(
      (list) => {
        if (!cancelled) setUsers(list)
      },
      (error: unknown) => {
        if (!cancelled) setUsers(error instanceof ApiError && error.status === 404 ? 'none' : 'error')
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
    try {
      await devApi.login(user.id)
      // Deu certo: a tela seguinte já é a resposta.
      void navigate(sitePath(params.get('voltar')), { replace: true })
    } catch (error) {
      setEntering(null)
      const content = failure('Não foi possível entrar.')(error)
      if (content && typeof content === 'object') toast.error(content.message, { description: content.description })
    }
  }

  if (users === 'loading') return <p className="page-status">Abrindo…</p>
  if (users === 'none') return <Navigate to="/" replace />
  if (users === 'error') {
    return (
      <DayLeaf title="Não deu para abrir" lamp="danger">
        <p role="alert">Os usuários de teste não carregaram. Confira se a API está rodando.</p>
        <button
          type="button"
          className="button button-primary"
          title="Carregar de novo os usuários de teste"
          onClick={retry}
        >
          Tentar de novo
        </button>
      </DayLeaf>
    )
  }
  return (
    <DayLeaf title="Quem vai marcar hoje?" lamp="attention">
      <p>Modo DEV: usuários de teste, sem senha e sem a Central.</p>
      <ul className={styles.users}>
        {users.map((user) => (
          <li key={user.id}>
            <button
              type="button"
              className={styles.user}
              title={entering === null ? `Entrar como ${user.name}, sem senha` : 'Espere: a entrada está em andamento'}
              disabled={entering !== null}
              onClick={() => void choose(user)}
            >
              {entering === user.id ? 'Entrando…' : user.name}
            </button>
          </li>
        ))}
      </ul>
    </DayLeaf>
  )
}
