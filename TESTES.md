# Testes: toda funcionalidade nova vem com testes

O [CLAUDE.md](CLAUDE.md) importa este arquivo, então ele vale em toda sessão.

## A regra

Toda funcionalidade nova, mudança de comportamento ou correção de bug vem com
testes **no mesmo branch**, no backend e no frontend, conforme o que mudou.

- **Correção de bug:** primeiro o teste que reproduz o bug, falhando; depois a
  correção.
- **Mudança intencional:** atualize o teste antigo e diga no resumo o que mudou.
- **Nunca faça um teste passar enfraquecendo-o:** nada de `.skip`, `.only`,
  asserção apagada ou valor trocado sem entender. Também não afrouxe regras de
  segurança (a conferência dos tokens da Central, o filtro pelo dono).
- **Teste que falhou sem ser de propósito vira lição** em
  [aprendizado/](aprendizado/README.md).

## Ferramentas

| Onde | Executor | Arquivos |
| --- | --- | --- |
| Backend, unitário | Vitest | `src/**/*.spec.ts`, ao lado do código |
| Backend, e2e | Vitest + Supertest, app real + PostgreSQL | `test/*.e2e-spec.ts` |
| Frontend | Vitest + jsdom + Testing Library | `src/**/*.test.ts(x)`, ao lado do código |

É Vitest, não Jest: os mocks são `vi.fn()` e `vi.stubGlobal()`. No backend os
globais (`describe`, `vi`) não precisam de import; no frontend, importe de
`vitest`.

## O que testar em cada mudança

| Mudou | Teste |
| --- | --- |
| Schema Zod | `*.schemas.spec.ts`: aceita o válido, recusa o inválido com a mensagem em português, descarta campos que o corpo não pode escolher |
| Regra em service | `*.service.spec.ts` com repositório falso: caminho feliz, 404, 409 e o filtro pelo dono |
| Rota nova ou permissão | e2e: 401 sem sessão, 400 com entrada inválida, 404 para o dado de outra pessoa, sucesso para o dono |
| Variável de ambiente | `config/env.spec.ts`: padrão, obrigatória faltando e valor inválido |
| Migration | rode o e2e: `test/global-setup.ts` compila e aplica as migrations antes |
| `database/backup/` | `test.sh`, com um PostgreSQL só dele: o que a cópia leva, quais são apagadas, a restauração e o que ela recusa |
| Função pura em `lib/` | `*.test.ts`, com vazio, acento, pontuação e virada de mês e de ano |
| Chamada em `api/client.ts` | `api/client.test.ts`: método, URL, corpo e a mensagem de erro que a tela mostra |
| Tela | `App.test.tsx`: o app inteiro contra o `fakeServer`, pelo que a pessoa vê e faz. Tela, janela ou estado novo entra também em `hints.test.tsx`, que cobra a dica (`title`) do que não se explica sozinho |

### Apoio do backend

- A Central dos e2e é falsa e fica em memória (`FakeCentral`, em
  `test/central.ts`): emite tokens de verdade, assinados com uma chave do teste.
  Nenhum teste precisa da Central rodando.
- `createApp()` (`test/app.ts`) devolve `{ app, central }`; `signInAs(app, central,
  newPerson())` faz o login inteiro e devolve o cookie. Apague quem criou com
  `removePeople`.
- Os e2e rodam com `APP_ENV=PROD`, seja qual for o seu `.env`. Só o
  `dev.e2e-spec.ts` liga o modo DEV, antes de carregar o `AppModule`, e usa
  `startApp` com um `fetch` espião: ali a Central nunca pode ser chamada.
- Mexeu no login? Teste os dois modos, e que a sessão de um não vale no outro.
  Teste também o que **não** pode entrar: `state` errado, token
  com assinatura, `iss` ou `aud` errados, aviso de saída com `nonce`.

### Apoio do frontend

- `fakeServer` (`src/test/habits.ts`) troca o `fetch` por um servidor em memória
  com as rotas da API, em PROD; com `devUsers`, em DEV. `answers` troca uma resposta (erro) e `heldResponse()`
  segura uma até o teste soltar (lentidão).
- O jsdom não navega: troque `./lib/leave` com `vi.mock` e confira para onde o
  `leaveFor` mandaria o navegador.
- Fixe o relógio com `vi.useFakeTimers({ toFake: ['Date'], now })`: falsear só o
  `Date` deixa o `userEvent` funcionar.
- `hintProblems()` (`src/test/hints.ts`) lista o ícone, o botão sem texto claro e o
  item bloqueado que estão sem dica, e as dicas repetidas: espere `[]`. A dica em si (o balão) é desenhada pelo navegador, e não
  aparece no jsdom nem em fotos.
- Avisos: procure em `region` "Notificações" e confira a cor pelo `data-kind`
  (`success`, `warning`, `error`, `loading`).
- O jsdom não abre `<dialog>` (o `test/setup.ts` completa) nem `popover`. Foco
  preso, Esc e a camada do topo só se conferem num navegador.

## Como escrever

- Nomes em português que descrevam o comportamento: `it('recusa a meta 8')`.
- Um comportamento por teste; busque elementos como a pessoa (`getByRole`,
  `getByLabelText`).
- No e2e, dê nome próprio ao que criar e apague no fim: o banco local tem dados
  de quem desenvolve. Não suponha banco vazio nem contagem fixa.
- Os arquivos e2e rodam um por vez (`fileParallelism: false`), porque dividem o
  mesmo banco. Não ligue o paralelismo sem dar um banco a cada arquivo.
- Ao testar uma regra importante, estrague a linha, veja o teste falhar e
  desfaça.

## Antes de dar a tarefa como pronta

```bash
npm run lint
npm test
npm run db:up && npm run test:e2e
npm run build     # o tsc confere também os tipos dos testes do frontend
npm run test:backup   # se mexeu em database/backup (no Windows, pelo Git Bash)
```

O `test:e2e` recompila o `backend/dist`: não rode junto com `npm run build`.

No resumo, diga os testes criados, o resultado de cada comando e as lições
registradas. O que não pôde rodar, diga que não rodou.

## Integração contínua

O GitHub Actions ([.github/workflows/ci.yml](.github/workflows/ci.yml)) roda este
mesmo checklist em todo push e em todo PR para `develop` e `main`:

| Job | O que confere |
| --- | --- |
| Backend (lint, unitários, build) | `npm run lint`, `npm test` e `npm run build` no `backend/` |
| Frontend (lint, testes, build) | o mesmo no `frontend/` |
| Backend e2e | `npm run test:e2e` contra o PostgreSQL do `database/` |
| Docker (imagens e teste de fumaça) | roda o `test:backup`; constrói e sobe tudo com `NODE_ENV=production` e confere pelo nginx a API, o site, o fallback da SPA, o 401 sem sessão, a entrada do modo DEV fechada, a página que explica a Central fora do ar, o aviso de saída falso recusado e a proteção contra CSRF; depois, com `LAN_HOST`, o https no IP da máquina: certificado, redirecionamento e só o site à vista; por fim, a cópia do dia e a restauração do banco do app |

- Um PR só está pronto com os quatro jobs verdes. Se o CI falhar, corrija na
  mesma branch e registre a lição em `aprendizado/`.
- A proteção das branches exige os jobs pelo nome: ao criar ou renomear um,
  atualize [.github/rulesets/branches.json](.github/rulesets/branches.json) e
  avise a pessoa para mudar a regra no GitHub. Nome que não existe mais trava
  todo PR à espera dele.
- Ao mudar scripts, versão do Node, variáveis de ambiente ou o
  `docker-compose.yml`, confira se o `ci.yml` precisa acompanhar.
