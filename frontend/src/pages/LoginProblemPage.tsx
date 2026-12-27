import { useSearchParams } from 'react-router'
import { CENTRAL_URL, loginUrl } from '../auth/central'
import { DayLeaf } from '../components/DayLeaf'
import { useDocumentTitle } from '../lib/useDocumentTitle'

/** Os motivos do backend (`LoginProblem`) e o `sessao`, que só o navegador percebe. */
const REASONS = new Map([
  ['central', 'A Central não respondeu. Espere um pouco e tente de novo.'],
  ['recusado', 'A Central não liberou a sua entrada. Peça a um administrador para conferir o seu acesso.'],
  ['expirou', 'O pedido de login venceu antes de terminar. É só tentar de novo.'],
  ['sessao', 'O navegador não guardou a sua entrada. Libere os cookies deste site e tente de novo.'],
])

/** `/nao-entrou?motivo=`: o login pela Central não terminou. */
export function LoginProblemPage() {
  useDocumentTitle('Não deu para entrar')
  const [params] = useSearchParams()
  const reason = REASONS.get(params.get('motivo') ?? '') ?? 'O login foi interrompido. Tente de novo.'

  return (
    <DayLeaf title="Não deu para entrar" lamp="danger">
      <p role="alert">{reason}</p>
      <a className="button button-primary" title="Abrir o login outra vez" href={loginUrl()}>
        Tentar de novo
      </a>
      <a
        className="button button-outline"
        title="Abrir o portal da Central, com os seus sistemas"
        href={CENTRAL_URL}
      >
        Voltar para a Central
      </a>
    </DayLeaf>
  )
}
