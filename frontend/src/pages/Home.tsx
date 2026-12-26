import { useAuth } from '../auth/context'
import { AppShell } from '../components/AppShell'
import { CalendarPage } from './CalendarPage'
import { ChooseUserPage } from './ChooseUserPage'

/** A mesma URL mostra a escolha de usuário ou, com sessão, o calendário dele. */
export function Home() {
  const { state } = useAuth()

  if (state.status === 'loading') return <p className="page-status">Abrindo…</p>
  if (state.status === 'anonymous') return <ChooseUserPage />
  return (
    // key: trocar de usuário começa a tela do zero, sem dados do anterior.
    <AppShell key={state.user.id} user={state.user}>
      <CalendarPage />
    </AppShell>
  )
}
