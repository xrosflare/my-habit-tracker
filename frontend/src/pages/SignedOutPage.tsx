import { loginUrl } from '../auth/central'
import { DayLeaf } from '../components/DayLeaf'
import { useDocumentTitle } from '../lib/useDocumentTitle'

/** `/saiu`: a Central devolve aqui quem saiu. Pública, para não abrir o login de novo. */
export function SignedOutPage() {
  useDocumentTitle('Você saiu')

  return (
    <DayLeaf title="Você saiu" lamp="ok">
      <p>A sessão terminou aqui, na Central e nos outros sistemas que estavam abertos.</p>
      <a className="button button-primary" title="Abrir o login para usar o app de novo" href={loginUrl()}>
        Entrar de novo
      </a>
    </DayLeaf>
  )
}
