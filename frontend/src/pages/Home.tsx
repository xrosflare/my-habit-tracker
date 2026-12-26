import { Outlet } from 'react-router'
import { useAuth } from '../auth/context'
import { AppShell } from '../components/AppShell'
import { ChooseUserPage } from './ChooseUserPage'

/** Sem sessão, toda URL mostra a escolha de usuário; com sessão, a página dela. */
export function Home() {
  const { state } = useAuth()

  if (state.status === 'loading') return <p className="page-status">Abrindo…</p>
  if (state.status === 'anonymous') return <ChooseUserPage />
  return (
    // key: trocar de usuário começa a tela do zero, sem dados do anterior.
    <AppShell key={state.user.id} user={state.user}>
      <Outlet />
    </AppShell>
  )
}
