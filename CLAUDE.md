# Hábitos: instruções para o Claude

Controle de hábitos com aparência de calendário: a pessoa cadastra um hábito,
diz quantas vezes por semana pretende fazer e marca os dias em que fez.
Responda e escreva textos de interface em **português do Brasil**; nomes no
código ficam em inglês.

## Estrutura

- `backend/`: API NestJS 12 (ESM), TypeORM e PostgreSQL. Documentação da versão
  atual do Nest: https://docs.nestjs.com/llms.txt.
- `frontend/`: React 19, Vite e React Router, com CSS Modules.
- `database/`: imagem do PostgreSQL. `database/backup/`: a cópia diária do banco.
- Raiz: `docker-compose.yml`, `.env.example` e scripts no `package.json`.
- `.github/workflows/ci.yml`: lint, testes, e2e, build e teste de fumaça das
  imagens Docker em todo push e PR. `.github/rulesets/`: proteção da `main`, da
  `develop` e das tags, para importar no GitHub.

## Comandos

```bash
npm run setup                 # instala dependências dos dois projetos
npm run db:up                 # só o PostgreSQL (porta 5442)
npm run dev:backend           # API em http://localhost:3010/api
npm run dev:frontend          # site em http://localhost:5183 (proxy de /api)
npm run docker:up             # tudo em containers -> http://localhost:8090
docker compose up -d          # aplica uma troca de APP_ENV no .env, sem reconstruir
npm run lint && npm test && npm run test:e2e && npm run build   # antes de dar como pronto
```

## Modo DEV e modo PROD (`APP_ENV`)

`APP_ENV` diz quem valida os usuários. Fica no `.env` da raiz (Docker) e no
`backend/.env` (`npm run dev:backend`); o frontend não tem a variável, a API é que
responde diferente.

- **`DEV`**: ninguém valida. A tela `/entrar` mostra três usuários fictícios
  (`backend/src/auth/dev/`), e a Central não é consultada nem precisa estar no ar.
- **`PROD`** (também quando falta): só a Central valida.
- Vai modificar o app? Ponha `APP_ENV=DEV` nos dois `.env` e trabalhe sem a Central.
  Mexeu em login, sessão ou saída? Confira também em `PROD`, com a Central no ar.
  No resumo, diga em que modo os `.env` ficaram.
- Três travas que não podem cair: sem a variável vale `PROD`; `DEV` não sobe com
  `NODE_ENV=production` nem com `APP_URL` ou `LAN_HOST` público; a sessão de um modo não
  vale no outro (`SessionAuth`).
- Em `PROD` as rotas `/auth/dev/*` não existem (`DevLoginModule` nem é carregado).
  O que for só de desenvolvimento entra nesse módulo.

## Rede local (`LAN_HOST`)

- Com `LAN_HOST` no `.env` da raiz, o nginx atende também em `https://<LAN_HOST>:8453`,
  para abrir o app em outro aparelho. Passo a passo no README, "Abrir em outro aparelho".
- `frontend/lan-https.sh` cria o certificado quando o container sobe. O arquivo é igual na
  Central, no Hábitos e no Minha Coleção: mudou aqui, mude nos três.
- O certificado raiz vale só para `localhost` e redes domésticas (`nameConstraints`), e a
  chave dele nunca chega ao backend, que recebe apenas a pasta `public`.
- Na rede aparece só o site: banco e API ficam presos a `127.0.0.1` na compose.
- Não troque o `$host` do nginx por `$http_host`: sem a porta, a proteção contra CSRF
  recusa um site que aponte o próprio nome para este computador.

## Cópia de segurança (`database/backup/`)

- O banco em uso tem dados de verdade. Nunca rode `docker compose down -v` nele, e teste
  numa cópia separada (`docker compose -p`, com outras portas, outros nomes de container e
  outro `BACKUP_DIR`).
- O serviço `backup` faz uma cópia por dia em `BACKUP_DIR` e só dá o nome definitivo depois
  de abri-la num PostgreSQL descartável. `backup.sh` não tem nada do Hábitos: o que muda
  vem das variáveis do Compose, para servir aos outros apps sem mudanças.
- Só apaga arquivo com o nome exato de uma cópia diária, e nunca a primeira do mês.
- Tabela nova com token ou segredo entra em `BACKUP_SKIP_DATA`.
- Subiu a versão do PostgreSQL? Mude os dois `Dockerfile` juntos.

## Relação com a Central App

Este app é **integrado** à Central App: não tem login próprio, e quem
diz quem é o usuário, e se pode entrar, é ela. O contrato é o `INTEGRACAO.md` da
Central: uma mudança no fluxo daqui precisa continuar valendo para ele.

- Não crie login, cadastro nem senha aqui. O único jeito de entrar sem a Central é o
  `APP_ENV=DEV`. Os testes têm a Central falsa deles (`backend/test/central.ts`).
- O id do usuário é o `sub` da Central. Nome e `username` vêm dela a cada login:
  não os edite aqui nem use o `username` para identificar alguém.
- A sessão fica no servidor (`TypeOrmSessionStore`, cookie `__Host-habits_sid`),
  presa ao `sid` da Central. Nenhum token vai para o navegador.
- Caminhos que derrubam a sessão, e os três precisam continuar funcionando: o
  aviso de saída (`POST /auth/backchannel-logout`), a conferência a cada 5
  minutos (`CentralSessions.isStillValid`) e o "Sair".
- Central recusou a renovação: a sessão acaba (401). Central não respondeu: 503,
  sem encerrar nada e sem deixar passar.
- Portas e nomes são a faixa 1 do `INTEGRACAO.md` da Central: 8090 (site), 3010
  (API), 5442 (PostgreSQL), 5183 (Vite), 8453 (https na rede local) e prefixo `habits`. Nunca use as portas
  da Central (8080, 3000, 5432, 5173).

## Regras do domínio

- A meta é a quantidade de **dias por semana** (1 a 7), em qualquer dia. A
  semana vai de domingo a sábado.
- Mudar a meta vale **da semana de hoje em diante**. `habits.weekly_goal` é a de agora, e as
  de antes ficam em `habit_past_goals`, cada uma até um sábado. Para qualquer conta de um dia
  que não seja hoje, use `goalOn(habit, day)` (`src/habits/goals.ts`), nunca
  `habit.weeklyGoal`. Num hábito criado na própria semana, mudar a meta é corrigi-la, e não
  guarda nada. A regra está em dois lugares, que mudam juntos: `HabitsService.keepGoal` e
  `withGoal`, que mostra o resultado antes de salvar.
- Sequência (`src/habits/streak.ts`): semanas seguidas com a meta **batida**. Mantida por
  justificativa não soma nem quebra; a semana de hoje só entra quando é batida.
- Hábito arquivado (`archived_at`) guarda tudo e continua dono do nome. A API devolve todos;
  o `useHabitCalendar` separa `habits`, os ativos, de `archived`. Só a visão do ano mostra os
  arquivados, e em todos os anos desde que começaram: é lá que se reativa.
- Uma marca por hábito e por dia (chave primária de `habit_checks`). Marcar e
  desmarcar são idempotentes.
- O dia é o do calendário da pessoa, em texto `AAAA-MM-DD`, sem hora nem fuso.
  No frontend, só `toDay` (`src/lib/calendar.ts`) olha o relógio; as outras
  contas são com texto e UTC. Não use `new Date()` direto nas telas.
- "14ª vez em janeiro, 29ª desde o início" conta até aquele dia, com ele, a partir da
  primeira marca (não do cadastro). É conta do frontend, com os dias de `/habits/history`,
  que traz todos, de todos os anos.
- A meta do mês (`src/habits/monthGoal.ts`) é a soma da meta de cada dia ÷ 7, arredondada:
  com a mesma meta no mês todo, meta × dias ÷ 7. No
  primeiro mês do hábito, os dias contam do começo dele: o cadastro ou a primeira
  marca, o que vier antes; a meta não fica abaixo da semanal, enquanto ela couber nesses
  dias. A porcentagem arredonda para baixo: 100% só com a meta batida.
- Justificativa (`habit_excuses`): um motivo e os dias, do primeiro ao último, em que
  não deu para fazer. Pode alcançar o futuro. Dois períodos do mesmo hábito nunca se
  cruzam: o `ExcusesService` trava o hábito e confere na mesma transação.
- Dia justificado **não é feito**: não entra em nenhuma contagem de vezes. Ele cobre a
  meta que faltou (`coveredTimes`, em `src/habits/excuses.ts`), e só até completar a da
  semana em que caiu: sete dias parados num hábito de uma vez por semana cobrem uma.
  Dia marcado como feito é só feito, mesmo dentro de uma justificativa.
- Meta completa com a ajuda de justificativas é "mantida", nunca "batida".
- Troca (`habit_swaps`): o que foi feito no lugar, uma por dia de justificativa, nunca em
  dia futuro. **Só dá nome ao dia**: não muda a meta coberta nem as vezes feitas. Some com
  a justificativa, ou quando ela deixa de cobrir o dia.
- Trocar por outro hábito da pessoa marca esse hábito na mesma transação; desfazer não
  desmarca. A troca guarda o nome dele, que fica se o hábito for excluído.
- As sugestões da janela são por imagem do hábito (`src/habits/swaps.ts`). Imagem nova
  entra lá, ou fica sem sugestão de propósito, como remédio e "não fumar": nada os
  substitui.
- O servidor não sabe o fuso da pessoa: aceita marcar até o dia seguinte em
  UTC. Quem bloqueia o futuro com exatidão é o frontend.

## Regras do backend

- Toda rota passa pelo guard de autenticação: abra com `@Public()` ou declare
  quem pode usar com `@Can…`. Rota sem declaração responde 403.
- Todo método de `HabitsService` e de `ExcusesService` recebe o `userId` e filtra por ele. O hábito de
  outra pessoa responde 404, nunca 403.
- Valide entradas com Zod (`*.schemas.ts`), com mensagens em português.
- Nunca devolva entidades: mapeie com `to*Response`.
- O banco muda só por migration (`npm run migration:generate`). Nunca ligue
  `synchronize`. Leia o SQL gerado.
- Imports relativos terminam em `.js`; testes usam Vitest (`vi.fn()`).

## Regras do frontend

- Chamadas à API passam por `src/api/client.ts`. Hábitos e marcas ficam em
  `src/habits/useHabitCalendar.ts`, que refaz a leitura que cruzou com uma
  gravação (`writes`): não grave por fora dele. A exceção é reativar na visão do ano, que não
  usa o hook. Ele tem os dias de todos os meses e relê tudo a cada troca de mês, para pegar o
  que foi marcado em outro aparelho. Enquanto relê, `doneCount` devolve `null`: a dica sai sem
  número, em vez de um número errado.
- Sem sessão, ou com qualquer 401, o `AuthProvider` leva à Central
  (`src/auth/central.ts`), que tem a trava contra ida e volta sem fim. As páginas
  `/saiu`, `/nao-entrou` e `/entrar` (modo DEV) são públicas e ficam fora dele. Para sair do React, use
  `leaveFor` (`src/lib/leave.ts`), que os testes trocam por um espião.
- Identidade: folhinha de parede. Folha branca, faixa azul de caneta, números na
  Sofia Sans Extra Condensed (`--font-display`), hoje circulado à caneta, hábito
  como carimbo com a imagem escolhida ou a inicial. Use os tokens de `src/index.css`; nada de cor fixa
  em CSS de componente, e todo token de cor existe nos dois temas.
- Cores de status: **verde** (`--ok`; `--ok-mark` e `--ok-text` sobre a folha) é
  tudo certo, ligado, selecionado ou meta batida; **âmbar** (`--attention`) é
  espera ou atenção; **vermelho** (`--danger`) é erro. Por isso nenhum hábito
  pode ser verde, âmbar ou vermelho.
- Cor nova de hábito: `HABIT_COLORS` no backend (`habit.entity.ts`) e no frontend
  (`api/types.ts`), `--habit-*` nos dois temas e `[data-color]` em `index.css`, e
  o nome em `HabitDialog.tsx`. Componentes usam só `var(--tint)`.
- Imagem nova de hábito: `HABIT_ICONS` no backend (`habit.entity.ts`) e no
  frontend (`api/types.ts`), com o desenho (lucide) e o nome em
  `src/habits/habitIcons.ts` e as frases de incentivo em `src/habits/cheers.ts`. O
  banco guarda o que a imagem representa (`water`), não o nome do desenho. Sem imagem
  (`null`), fica a inicial.
- As frases de `cheers.ts` valem em qualquer dia do mês e para qualquer pessoa: sem
  prazo, sem quantidade e sem supor o gênero. O que falta fica com `closing`, que nunca
  promete uma meta que já não cabe no mês.
- Toda ação passa por `toast.action` (`src/toast/`): espera âmbar depois de 1 s,
  verde ou vermelho no fim. Erro de formulário aparece ao lado do campo **e** no
  aviso. O botão em andamento fica desabilitado e diz o que faz ("Salvando…").
- Tem dica (`title`) o que não se explica sozinho: ícone, botão sem texto claro (as
  setas, os dias) e o que está bloqueado, com o motivo. Em botão com texto claro e
  campo com rótulo é opcional: só se acrescentar algo. Cite o hábito ou o dia, para
  não repetir a mesma dica. `Stamp` só recebe `title` fora de um botão ou nos dias
  do mês; no resto vale a do botão. `hintProblems` (`src/test/hints.ts`) acusa o que
  faltar.
- O que a pessoa precisa saber para preencher um campo (limite, formato) fica escrito
  embaixo dele, na classe `hint`, ligado por `aria-describedby`.
- Mantenha responsivo, com foco visível e `prefers-reduced-motion`.

## Variáveis de ambiente

Ao criar ou mudar uma variável, atualize `backend/src/config/env.ts`,
`backend/.env.example`, `.env.example`, `docker-compose.yml` e, se preciso, o
`ci.yml`. Arquivos `.env` nunca são commitados.

## Testes

@TESTES.md

## Aprendizado

Teste que falhou sem ser de propósito, comando quebrado ou suposição errada vira
lição em `aprendizado/` antes de dar a tarefa como pronta
([como escrever](aprendizado/README.md)). Só o índice fica sempre no contexto:

@aprendizado/INDICE.md

## Pendências

Percebeu algo que falta durante outra tarefa? Anote em
[PENDENCIAS.md](PENDENCIAS.md) e siga. Item resolvido sai da lista no mesmo PR.

## Commits e pull requests

- Branches: `main` é produção e `develop` junta o que está pronto. As duas só
  recebem pull request com o CI verde: crie `feat/*` ou `fix/*` a partir da
  `develop` e abra o PR para ela.
- Commits pequenos, no formato Conventional Commits com descrição em português
  (`feat(backend): ...`, `docs: ...`).
- Sem linhas de co-autoria nem assinaturas de IA em commits e PRs.
- Só faça commit ou push quando a pessoa pedir.
