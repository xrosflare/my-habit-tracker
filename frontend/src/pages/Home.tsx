import { Outlet } from 'react-router'
import { useAuth } from '../auth/context'
import { AppShell } from '../components/AppShell'
import { DayLeaf } from '../components/DayLeaf'

/** As páginas do app: só aparecem com a sessão confirmada pela API. */
export function Home() {
  const { state, retry } = useAuth()

  if (state.status === 'loading') return <p className="page-status">Abrindo…</p>
  if (state.status === 'leaving') return <p className="page-status">Abrindo a Central…</p>
  if (state.status === 'unavailable') {
    return (
      <DayLeaf title="Não deu para abrir" lamp="danger">
        <p role="alert">{state.message}</p>
        <button type="button" className="button button-primary" onClick={retry}>
          Tentar de novo
        </button>
      </DayLeaf>
    )
  }
  return (
    // key: quem entra depois começa a tela do zero, sem dados do anterior.
    <AppShell key={state.user.id} user={state.user}>
      <Outlet />
    </AppShell>
  )
}
