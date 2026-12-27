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

O `.env.example` já vem no **modo DEV**: três usuários fictícios para escolher, sem
senha e sem nenhum outro sistema rodando. Para entrar com contas de verdade, ligue
o [modo PROD](#modo-prod-login-pela-central). Ao iniciar, a API aplica as
migrations sozinha.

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

## Modo DEV e modo PROD

A variável `APP_ENV` diz quem valida os usuários:

| `APP_ENV` | Quem entra | Central App |
| --------- | ---------- | ----------- |
| `DEV` | quem escolher um dos três usuários fictícios, sem senha | não é usada |
| `PROD` (padrão) | quem tem conta e acesso liberado na Central | precisa estar rodando |

Para trocar, mude o valor e reinicie só a API:

- **Docker** (`.env` da raiz): `docker compose up -d`.
- **Local** (`backend/.env`): pare e rode de novo `npm run dev:backend`.

Os dados não se misturam: cada usuário fictício tem os próprios hábitos, e a sessão
de um modo não vale no outro. No modo DEV, o cabeçalho mostra "Modo DEV" com uma
luz âmbar.

Para o modo DEV nunca abrir um servidor de verdade, a API não sobe com ele quando
`NODE_ENV=production` ou quando `APP_URL` não é o localhost.

### Modo PROD: login pela Central

Quem faz o login é a [Central App](https://github.com/xrosflare/centralApp): ela
precisa estar rodando antes (no seu computador, em http://localhost:8080). Uma vez
só, com uma conta de administrador dela:

1. Em **Administração → Sistemas**, cadastre o Hábitos com a URL
   `http://localhost:8090`.
2. Abra **Editar → Ligar login único**. Os endereços já vêm preenchidos; para
   usar também o Vite (opção 2), acrescente
   `http://localhost:5183/api/auth/oidc/central/callback` em "Retorno do login" e
   `http://localhost:5183/saiu` em "Retorno da saída".
3. A Central mostra `CENTRAL_CLIENT_ID` e `CENTRAL_CLIENT_SECRET` **uma vez**:
   cole os dois no `.env`, com `APP_ENV=PROD`, e reinicie a API.
4. Em **Administração → Usuários**, libere o Hábitos para quem vai usar.

Pelo Vite, sair na Central não derruba a sessão na hora: o aviso dela vai para um
endereço só, o da porta 8090. A sessão cai na conferência seguinte, em até 5
minutos.

#### Como a entrada funciona

O app não tem cadastro, login nem senha. Sem sessão, ele leva à Central; quem já
entrou nela passa direto, sem digitar nada. Só entra quem tem conta ativa e o
Hábitos liberado pelo administrador.

A sessão daqui depende da sessão da Central:

- **Sair** encerra as duas e as dos outros sistemas abertos.
- Sair na Central, ser desativado ou perder o acesso derruba a sessão daqui na
  hora, pelo aviso que a Central manda.
- Se o aviso se perder, a conferência a cada 5 minutos encerra a sessão.
- Se a Central ficar fora do ar, o app espera: responde que ela não respondeu,
  sem encerrar a sessão, e volta a funcionar quando ela voltar.

O contrato completo está no `INTEGRACAO.md` da Central.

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
| `frontend/.env.example` | Normalmente não precisa                              |

A API valida as variáveis ao iniciar e não sobe se faltar alguma obrigatória:
`APP_URL`, `DB_USER`, `DB_PASSWORD` e `DB_NAME`; em PROD, também `CENTRAL_ISSUER`,
`CENTRAL_CLIENT_ID` e `CENTRAL_CLIENT_SECRET`.

## API

Todas as rotas ficam sob `/api` e, menos as públicas, exigem a sessão (cookie
`__Host-habits_sid`). Cada pessoa só vê e altera os próprios hábitos: o de
outra responde 404. Com a Central fora do ar, a conferência da sessão responde 503.

| Método | Rota                       | Acesso  | Descrição                                            |
| ------ | -------------------------- | ------- | ---------------------------------------------------- |
| GET    | `/health`                  | público | Saúde da API e do banco                              |
| GET    | `/auth/oidc/central/login` | público | Leva à Central; `redirectTo` é a página de volta     |
| GET    | `/auth/oidc/central/callback` | público | Volta da Central: confere e abre a sessão         |
| POST   | `/auth/backchannel-logout` | público | Aviso de saída da Central; só vale assinado por ela  |
| POST   | `/auth/logout`             | público | Encerra a sessão e devolve a saída da Central (`redirectTo`) |
| GET    | `/auth/central`            | público | Leva ao portal da Central                            |
| GET    | `/auth/me`                 | sessão  | Usuário da sessão (`dev: true` se for fictício)      |
| GET    | `/auth/dev/users`          | público | Usuários fictícios. Só existe em DEV                 |
| POST   | `/auth/dev/login`          | público | Entra como um deles (`userId`). Só existe em DEV     |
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
