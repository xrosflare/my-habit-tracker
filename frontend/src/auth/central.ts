import { apiUrl } from '../api/client'
import { leaveFor } from '../lib/leave'

/** Página pública que explica um login que não terminou, com `?motivo=`. */
export const LOGIN_PROBLEM_PATH = '/nao-entrou'

/**
 * Vai no fim da página de volta: quem chega com ela acabou de passar pela
 * Central, e a API abriu a sessão. Some do endereço assim que a sessão aparece.
 */
const RETURNED = '#entrou'

/** Portal da Central. */
export const CENTRAL_URL = apiUrl('/auth/central')

/** Endereço que leva à Central e volta para `path`. */
export const loginUrl = (path = '/') =>
  apiUrl(`/auth/oidc/central/login?${new URLSearchParams({ redirectTo: path + RETURNED }).toString()}`)

/**
 * Sem sessão: vai para a Central, que só pede a senha se precisar, e volta para
 * a página atual. Quem acabou de voltar e continua sem sessão está num
 * navegador que recusou o cookie: para e explica, em vez de ir e voltar para
 * sempre.
 */
export function goToCentral() {
  const { pathname, search, hash } = window.location
  leaveFor(hash === RETURNED ? `${LOGIN_PROBLEM_PATH}?motivo=sessao` : loginUrl(pathname + search))
}

/** A sessão abriu: tira a marca do endereço. */
export function loginFinished() {
  const { pathname, search, hash } = window.location
  if (hash === RETURNED) window.history.replaceState(window.history.state, '', pathname + search)
}
