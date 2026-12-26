import { createContext, useContext } from 'react'
import type { User } from '../api/types'

export type AuthState =
  | { status: 'loading' }
  | { status: 'anonymous' }
  | { status: 'authenticated'; user: User }

export interface AuthContextValue {
  state: AuthState
  /** Abre a sessão do usuário escolhido. Rejeita se a API recusar. */
  enter: (userId: string) => Promise<void>
  /** Encerra a sessão na API. `false` se não conseguiu (a sessão continua aberta). */
  leave: () => Promise<boolean>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth precisa estar dentro de <AuthProvider>')
  return value
}
