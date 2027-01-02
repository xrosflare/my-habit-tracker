# Índice de aprendizado

Uma regra por linha. Abra a lição (em `aprendizado/`) quando a tarefa mexer
naquela área. Como registrar uma nova: [README.md](README.md).

## Backend

- [`upsert` altera o objeto](backend-upsert-altera-o-objeto.md): `upsert`, `insert` e `save` do TypeORM escrevem no objeto recebido; se ele continua em uso (constante, cache), passe uma cópia.
- [`refine` com campo inválido](backend-zod-refine-roda-com-campo-invalido.md): no Zod 4, erro de formato não interrompe a validação; campo que um `refine` do objeto compara leva `abort: true`, e o teste espera a lista exata de mensagens.
- [Entidades que se importam](backend-entidades-que-se-importam.md): relação dos dois lados leva `Relation<>` no tipo; sem ele, tipos, lint e build passam, e a API não sobe.
- [Entidade nova nas opções do banco](backend-entidade-nova-nas-opcoes-do-banco.md): ponha-a em `database.options.ts` antes de gerar a migration; os tipos e os unitários passam sem ela, a API não sobe.

## Frontend

- [Safari e cookie Secure no localhost](frontend-safari-cookie-secure-localhost.md): o WebKit não guarda a sessão em `http://localhost`; teste nele por HTTPS e não afrouxe o cookie.
- [Textos colados em telas estreitas](frontend-textos-colados-telas-estreitas.md): em grade de colunas iguais, meça o texto contra a coluna e olhe a foto em 280 px; medir só rolagem não basta.
- [Foco inicial esconde o topo da janela](frontend-foco-inicial-esconde-o-topo-da-janela.md): `data-autofocus` rola até o campo; com algo acima dele, confira a janela recém-aberta em 320 × 568.
- [Proporção em trecho curto](frontend-proporcao-em-trecho-curto.md): meta proporcional arredondada cai abaixo da meta da semana quando restam poucos dias; teste a conta com 1 a 6 dias, não só com o mês cheio.
- [Itens esticados desalinham](frontend-itens-esticados-desalinham.md): linha que só alguns itens da fileira têm pede `align-content: start`; olhe a foto de uma fileira misturada.
- [Trava de ida e volta no login](frontend-trava-de-ida-e-volta-no-login.md): para saber se a pessoa voltou da Central, use a marca no endereço (`#entrou`), não o tempo; percorra também os caminhos de quem desiste no meio.

## Testes e banco

- [e2e em paralelo no mesmo banco](testes-e2e-paralelo-mesmo-banco.md): arquivos que dividem o banco rodam um por vez; o mesmo commit verde numa branch e vermelho em outra é interferência entre testes, não azar.
- [Espera frouxa no roteiro de navegador](testes-espera-frouxa-no-roteiro-de-navegador.md): espere por algo que só existe depois da ação, no próprio item; falha intermitente se confirma atrasando a API, não repetindo.
- [`elementFromPoint` e janela aberta](testes-elementfrompoint-ignora-o-aviso.md): ele pula o que está inerte e diz que o aviso sumiu; o que está à vista se confere por foto.
- [Banco pronto antes da hora](testes-banco-pronto-antes-da-hora.md): com o volume vazio, o banco fica `healthy` e ainda reinicia; quem conecta nele tenta de novo, e o teste espera pela rede (`-h 127.0.0.1`).
- [Suítes demais ao mesmo tempo](testes-suites-demais-ao-mesmo-tempo.md): com o Docker no ar, no máximo duas por vez e com `--maxWorkers`; tempo estourado pode ser só falta de CPU.

## Git e ferramentas

- [Teste de fumaça antes do CI](ferramentas-teste-de-fumaca-antes-do-ci.md): mudou o passo do Docker no `ci.yml`, rode o trecho aqui com as variáveis do job antes de enviar; no CI não há Central no ar.
- [`curl` do Windows e certificado próprio](ferramentas-curl-do-windows-certificado-proprio.md): no Git Bash, teste o https da rede local com `--ssl-no-revoke`; certificados se comparam pela impressão digital, não pelo texto.
- [`patch` entre projetos](ferramentas-patch-entre-projetos.md): use `-F0`; com tolerância, o trecho pode cair em outro lugar e ainda passar nos tipos e no lint.
