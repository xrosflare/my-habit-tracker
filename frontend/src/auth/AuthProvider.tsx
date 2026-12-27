import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ApiError, authApi, onUnauthorized } from '../api/client'
import { leaveFor } from '../lib/leave'
import { useToast } from '../toast/context'
import { failure } from '../toast/failure'
import { goToCentral, loginFinished } from './central'
import { AuthContext, type AuthState } from './context'

/**
 * Sessão de quem está usando o app. Aqui não há login: sem sessão, o navegador
 * vai para a Central, e ela o devolve já com a sessão aberta. No modo DEV, a API
 * troca a Central pela tela que escolhe um usuário fictício.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const toast = useToast()
  const [state, setState] = useState<AuthState>({ status: 'loading' })
  // Lido pelos callbacks (nunca no render), que não esperam o próximo render.
  const status = useRef(state.status)

  const change = useCallback((next: AuthState) => {
    status.current = next.status
    setState(next)
  }, [])

  const check = useCallback(() => {
    authApi.me().then(
      (user) => {
        if (status.current === 'leaving') return
        loginFinished()
        change({ status: 'authenticated', user })
      },
      (error: unknown) => {
        // O 401 já levou à Central. Com o calendário aberto, uma conferência
        // que falhou por outro motivo não tira a pessoa da tela.
        if (status.current !== 'loading') return
        change({ status: 'unavailable', message: error instanceof ApiError ? error.message : 'Tente de novo.' })
      },
    )
  }, [change])

  const retry = useCallback(() => {
    change({ status: 'loading' })
    check()
  }, [change, check])

  // Qualquer 401: sem sessão, ou ela acabou (saiu na Central ou em outra
  // aplicação, perdeu o acesso, ficou parada demais). Várias chamadas juntas
  // saem uma vez só.
  useEffect(() => {
    onUnauthorized(() => {
      if (status.current === 'leaving') return
      if (status.current === 'authenticated') toast.warning('Sua sessão terminou. Abrindo o login…')
      change({ status: 'leaving' })
      goToCentral()
    })
    return () => onUnauthorized(null)
  }, [change, toast])

  // Pergunta ao abrir e sempre que a aba volta para a frente: quem saiu na
  // Central, em outra aba, não continua vendo o calendário aqui.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && status.current === 'authenticated') check()
    }
    // O botão Voltar pode trazer a página como ela estava ao sair.
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) retry()
    }
    check()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('pageshow', onPageShow)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('pageshow', onPageShow)
    }
  }, [check, retry])

  // Só sai depois que a API encerra a sessão: se a chamada falhar, o cookie
  // continua valendo, e fingir a saída deixaria a sessão aberta no navegador.
  const leave = useCallback(async () => {
    try {
      const { redirectTo } = await toast.action(authApi.logout(), {
        loading: 'Saindo…',
        success: 'Você saiu.',
        error: failure('Não foi possível sair.'),
      })
      change({ status: 'leaving' })
      leaveFor(redirectTo)
      return true
    } catch {
      return false
    }
  }, [change, toast])

  const value = useMemo(() => ({ state, retry, leave }), [state, retry, leave])
  return <AuthContext value={value}>{children}</AuthContext>
}
