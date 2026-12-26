# Hábitos

[![CI](https://github.com/xrosflare/my-habit-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/xrosflare/my-habit-tracker/actions/workflows/ci.yml)

Controle de hábitos com cara de folhinha de parede. A pessoa cadastra um
hábito, escolhe uma imagem para ele, diz quantas vezes por semana pretende fazer
e carimba no calendário os dias em que fez. O painel "Esta semana" mostra quanto
falta para cada meta, e a "Visão do ano", quantas vezes cada hábito foi feito mês
a mês.

| Pasta       | O que é                                                          |
| ----------- | ---------------------------------------------------------------- |
| `backend/`  | API em NestJS 12 + TypeORM + PostgreSQL (com `Dockerfile`)       |
| `frontend/` | React 19 + Vite + React Router, servido por nginx no Docker      |
| `database/` | Imagem do PostgreSQL (`Dockerfile` e script de inicialização)    |
| raiz        | `docker-compose.yml`, `.env.example` e scripts dos dois projetos |

## Como rodar

Os `.env.example` já vêm prontos para o seu computador: basta copiar. Ao
iniciar, a API aplica as migrations e cria os usuários de desenvolvimento.

### Opção 1: tudo em containers (só precisa do Docker)

```bash
cp .env.example .env
npm run docker:up        # ou: docker compose up -d --build
```

Acesse http://localhost:8090. Os dados ficam num volume (`habits_pgdata`) e
sobrevivem a `docker compose down`. Para apagar tudo, inclusive os dados:
`docker compose down -v`.

### Opção 2: desenvolvimento local (Node.js 24 e Docker)

```bash
npm run setup                          # dependências do backend e do frontend
cp backend/.env.example backend/.env
npm run db:up                          # só o PostgreSQL (porta 5442)

npm run dev:backend                    # API em http://localhost:3010/api
npm run dev:frontend                   # em outro terminal: http://localhost:5183
```

No Safari, a entrada não funciona em `http://localhost`: ele só guarda o cookie da
sessão com HTTPS. No computador, use Chrome, Edge ou Firefox.

## Entrada: três usuários, sem senha

Por enquanto o app abre na escolha entre **Ana Souza**, **Bruno Lima** e
**Carla Dias**, usuários fictícios criados com `DEV_LOGIN_ENABLED=true`. Cada
um tem os próprios hábitos. A sessão fica no navegador: ao reabrir, o app vai
direto para o calendário de quem entrou por último, até a sessão vencer.
"Trocar de usuário", no cabeçalho, volta para a escolha.

Isso é provisório. O login de verdade virá da
[Central App](https://github.com/xrosflare/centralApp): só entra quem tem conta
nela e recebeu acesso a este sistema (veja [PENDENCIAS.md](PENDENCIAS.md)).
Com `NODE_ENV=production` a API se recusa a iniciar com a entrada sem senha
ligada; sem ela, ninguém entra até o login da Central existir.

## Como funciona

- A meta é uma **quantidade de dias por semana** (1 a 7), em qualquer dia. A
  semana vai de domingo a sábado.
- Cada hábito tem **no máximo uma marca por dia**.
- A imagem do hábito sai de uma galeria pronta e aparece no dia, na lista e na
  visão do ano. Sem imagem, o carimbo mostra a inicial do nome. O traço verde
  no canto quer dizer feito.
- Dá para marcar hoje e dias passados; dias futuros ficam bloqueados.
- A "Visão do ano" mostra, por hábito, a data de criação, as vezes em cada mês,
  no ano e no total. Marcar um dia de antes da criação também conta. As barras
  têm a mesma escala (31 dias) em todos os hábitos.
- Mudar a meta vale para todas as semanas, inclusive as passadas.
- Excluir um hábito apaga também os dias marcados.

## Variáveis de ambiente

Cada `.env.example` explica, variável por variável, o que configurar. Os
arquivos `.env` nunca vão para o git.

| Arquivo                 | Quando usar                                         |
| ----------------------- | --------------------------------------------------- |
| `.env.example`          | Rodando tudo com Docker Compose (opção 1)           |
| `backend/.env.example`  | Rodando a API com `npm` (opção 2)                   |
| `frontend/.env.example` | Só se a API ficar em outro domínio (`VITE_API_URL`) |

A API valida as variáveis ao iniciar e não sobe se faltar alguma obrigatória
(`DB_USER`, `DB_PASSWORD`, `DB_NAME`).

## API

Todas as rotas ficam sob `/api` e, menos as públicas, exigem a sessão (cookie
`__Host-habits_sid`). Cada pessoa só vê e altera os próprios hábitos: o de
outra responde 404.

| Método | Rota                       | Acesso  | Descrição                                            |
| ------ | -------------------------- | ------- | ---------------------------------------------------- |
| GET    | `/health`                  | público | Saúde da API e do banco                              |
| GET    | `/auth/options`            | público | Usuários que podem ser escolhidos (`devUsers`)       |
| POST   | `/auth/dev-login`          | público | Entra como o usuário (`userId`); só com `DEV_LOGIN_ENABLED=true` |
| POST   | `/auth/logout`             | público | Encerra a sessão deste navegador                     |
| GET    | `/auth/me`                 | sessão  | Usuário da sessão                                    |
| GET    | `/habits`                  | sessão  | Hábitos do usuário                                   |
| POST   | `/habits`                  | sessão  | Cria (`name`, `weeklyGoal` de 1 a 7, `color` e, opcional, `icon`) |
| PATCH  | `/habits/:id`              | sessão  | Altera qualquer um dos campos (`icon: null` tira a imagem) |
| DELETE | `/habits/:id`              | sessão  | Exclui o hábito e as marcas                          |
| GET    | `/habits/history`          | sessão  | Data de criação e dias feitos por mês de cada hábito |
| GET    | `/habits/checks?from&to`   | sessão  | Dias marcados no intervalo (`AAAA-MM-DD`, até 62 dias) |
| PUT    | `/habits/:id/checks/:date` | sessão  | Marca o dia (repetir não duplica)                    |
| DELETE | `/habits/:id/checks/:date` | sessão  | Desmarca o dia                                       |

## Banco de dados

O schema muda só por migrations (o `synchronize` fica desligado). Depois de
alterar uma entidade:

```bash
cd backend
npm run migration:generate -- src/database/migrations/NomeDaMudanca
```

## Testes

```bash
npm run lint
npm test               # unitários do backend e testes do frontend
npm run test:e2e       # API de ponta a ponta (precisa do banco: npm run db:up)
npm run build
```

As regras estão em [TESTES.md](TESTES.md).

### CI (GitHub Actions)

A cada push e a cada pull request para `develop` ou `main`, o
[workflow de CI](.github/workflows/ci.yml) roda tudo isso nas máquinas do
GitHub e ainda sobe as imagens Docker em modo de produção para um teste de
fumaça. Não precisa de servidor nem segredo. O resultado aparece na aba
**Actions** e no próprio pull request.

Para que nada entre na `main` nem na `develop` sem o CI verde, o repositório
traz as regras de proteção prontas. O GitHub não as aplica sozinho: importe as
duas uma vez, em **Settings → Rules → Rulesets → New ruleset → Import a
ruleset**, e confirme em **Create**:

| Arquivo | O que protege |
| --- | --- |
| [branches.json](.github/rulesets/branches.json) | `main` e `develop`: só por pull request, com os quatro jobs do CI verdes, sem apagar a branch nem `push --force` |
| [tags.json](.github/rulesets/tags.json) | Tags `v*`: não podem ser movidas nem apagadas |
