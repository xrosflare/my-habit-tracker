import { createContext, useContext } from 'react'
import type { User } from '../api/types'

export type AuthState =
  | { status: 'loading' }
  /** O navegador está indo para a Central (entrar ou sair). */
  | { status: 'leaving' }
  /** Não deu para saber se há sessão: a API ou a Central não respondeu. */
  | { status: 'unavailable'; message: string }
  | { status: 'authenticated'; user: User }

export interface AuthContextValue {
  state: AuthState
  /** Pergunta de novo à API quem está na sessão. */
  retry: () => void
  /** Sai daqui e da Central. `false` se não conseguiu (a sessão continua aberta). */
  leave: () => Promise<boolean>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth precisa estar dentro de <AuthProvider>')
  return value
}
