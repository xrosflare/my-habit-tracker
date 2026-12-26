import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { authApi, onUnauthorized } from '../api/client'
import { useToast } from '../toast/context'
import { failure } from '../toast/failure'
import { AuthContext, type AuthState } from './context'

/**
 * Sessão de quem está usando o app. Hoje se entra escolhendo um usuário; com o
 * login único da Central, muda só o `enter` (vira um redirecionamento).
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const toast = useToast()
  const [state, setState] = useState<AuthState>({ status: 'loading' })
  // Lido pelos callbacks (nunca no render) para saber se havia sessão aberta.
  const status = useRef(state.status)

  useEffect(() => {
    status.current = state.status
  }, [state.status])

  const end = useCallback(() => {
    status.current = 'anonymous'
    setState({ status: 'anonymous' })
  }, [])

  // 401 com a sessão aberta: ela acabou no servidor (tempo sem uso, saiu em
  // outra aba). Várias chamadas juntas avisam uma vez só.
  useEffect(() => {
    onUnauthorized(() => {
      if (status.current !== 'authenticated') return
      end()
      toast.warning('Sua sessão terminou. Escolha o usuário de novo.')
    })
    return () => onUnauthorized(null)
  }, [end, toast])

  // Ao abrir a página, pergunta à API se o cookie de sessão ainda vale.
  useEffect(() => {
    let cancelled = false
    authApi.me().then(
      (user) => {
        if (!cancelled) setState({ status: 'authenticated', user })
      },
      () => {
        if (!cancelled) setState({ status: 'anonymous' })
      },
    )
    return () => {
      cancelled = true
    }
  }, [])

  const enter = useCallback(async (userId: string) => {
    const user = await authApi.devLogin(userId)
    setState({ status: 'authenticated', user })
  }, [])

  // Só sai depois que a API encerra a sessão: se a chamada falhar, o cookie
  // continua valendo, e fingir a saída deixaria a sessão aberta no navegador.
  const leave = useCallback(async () => {
    try {
      await toast.action(authApi.logout(), {
        loading: 'Saindo…',
        success: 'Você saiu. Escolha quem vai marcar agora.',
        error: failure('Não foi possível trocar de usuário.'),
      })
    } catch {
      return false
    }
    end()
    return true
  }, [end, toast])

  const value = useMemo(() => ({ state, enter, leave }), [state, enter, leave])
  return <AuthContext value={value}>{children}</AuthContext>
}
