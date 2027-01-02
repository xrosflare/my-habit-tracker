# Hábitos

[![CI](https://github.com/xrosflare/my-habit-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/xrosflare/my-habit-tracker/actions/workflows/ci.yml)

Controle de hábitos com cara de folhinha de parede. A pessoa cadastra um
hábito, escolhe uma imagem para ele, diz quantas vezes por semana pretende fazer
e carimba no calendário os dias em que fez. O painel "Esta semana" mostra quanto
falta para cada meta e quantas vezes cada hábito já foi feito no mês, e a "Visão do
ano", quantas vezes ele foi feito mês a mês. Quando não deu para fazer, e não foi por
culpa da pessoa, ela justifica os dias, diz o que fez no lugar, se fez algo, e não perde
a meta. As semanas seguidas na meta formam uma sequência, e um hábito que ficou para trás
pode ser arquivado sem perder a história.

| Pasta       | O que é                                                          |
| ----------- | ---------------------------------------------------------------- |
| `backend/`  | API em NestJS 12 + TypeORM + PostgreSQL (com `Dockerfile`)       |
| `frontend/` | React 19 + Vite + React Router, servido por nginx no Docker      |
| `database/` | Imagem do PostgreSQL e a cópia diária do banco (`backup/`)       |
| raiz        | `docker-compose.yml`, `.env.example` e scripts dos dois projetos |

## Como rodar

O `.env.example` já vem no **modo DEV**: três usuários fictícios para escolher, sem
senha e sem nenhum outro app rodando. Para entrar com contas de verdade, ligue
o [modo PROD](#modo-prod-login-pela-central). Ao iniciar, a API aplica as
migrations sozinha.

### Opção 1: tudo em containers (só precisa do Docker)

```bash
cp .env.example .env
npm run docker:up        # ou: docker compose up -d --build
```

Acesse http://localhost:8090. Os dados ficam num volume (`habits_pgdata`) e
sobrevivem a `docker compose down`. Para apagar tudo, inclusive os dados:
`docker compose down -v`. Há uma [cópia por dia](#cópia-de-segurança) fora do volume.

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

### Abrir em outro aparelho (rede local)

Para usar o Hábitos no celular ou em outro computador da mesma rede, com tudo em
containers (opção 1):

1. Descubra o IP deste computador (no Windows, `ipconfig`, "Endereço IPv4"), ponha em
   `LAN_HOST` no `.env` e rode `docker compose up -d`.
2. No outro aparelho, abra `http://<IP>:8090/certificado.crt` e instale o
   certificado. É uma vez por aparelho, e vale para todos os apps desta máquina:
   - **iPhone e iPad** (pelo Safari): Ajustes → Perfil Baixado → Instalar, em até 8
     minutos; depois Ajustes → Geral → Sobre → Certificados Confiáveis → ligue "Apps
     locais".
   - **Android:** Configurações → Segurança → Criptografia e credenciais → Instalar um
     certificado → Certificado de CA. O caminho muda um pouco entre as marcas.
   - **Windows:** abra o arquivo → Instalar Certificado → Usuário Atual → "Autoridades
     de Certificação Raiz Confiáveis".
3. Abra `https://<IP>:8453`. O endereço `http://<IP>:8090` leva a ele.

Sem instalar o certificado, o navegador mostra um aviso e deixa continuar; o iPhone,
porém, pode não tocar áudio e vídeo assim. O https é necessário: fora do `localhost`, o
navegador só guarda a sessão nele.

- **O IP mudou?** Troque o `LAN_HOST` e rode `docker compose up -d`. O certificado
  instalado continua valendo. Para o IP não mudar, reserve-o no roteador.
- **Quem alcança:** só a rede local, e só o site. O banco e a API direta atendem apenas
  neste computador. Em `DEV` a entrada não tem senha: quem
  estiver na rede também entra.
- **O certificado** só vale para `localhost` e endereços de rede doméstica: não serve
  para se passar por um site da internet. Fica em `~/.local-https`; não compartilhe a
  subpasta `private`. Se ela for apagada, nasce outro, e os aparelhos precisam instalar
  de novo.
- O Vite (porta 5183) continua só neste computador.

Em `PROD`, a Central também precisa estar aberta à rede, e cada app passa a ter um
endereço só, o do IP, inclusive neste computador:

- no `.env` da Central: `LAN_HOST` e `OIDC_ISSUER=https://<IP>:8443`;
- no `.env` daqui: `APP_URL=https://<IP>:8453` e `CENTRAL_ISSUER=https://<IP>:8443`;
- na Central, em Administração → Apps → Editar: troque `http://localhost:8090` por
  `https://<IP>:8453` na URL e nos três endereços do login único.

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
`NODE_ENV=production` ou quando `APP_URL` não é o localhost nem um endereço da rede local.

### Modo PROD: login pela Central

Quem faz o login é a [Central App](https://github.com/xrosflare/centralApp): ela
precisa estar rodando antes (no seu computador, em http://localhost:8080). Uma vez
só, com uma conta de administrador dela:

1. Em **Administração → Apps**, cadastre o Hábitos com a URL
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

- **Sair** encerra as duas e as dos outros apps abertos.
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
- O painel "Esta semana" conta as vezes no **mês corrente**, mesmo com o calendário
  em outro mês.
- Com o mouse no carimbo de um dia, a dica diz qual vez foi aquela: "14ª vez em
  janeiro, 29ª desde o início". No primeiro mês do hábito os dois números são iguais,
  e só o do mês aparece. Sem mouse, a mesma frase está na lista que abre ao tocar no
  dia.
- Ao editar um hábito, a janela abre com o mês dele diante da **meta do mês** e uma
  saudação. A meta é a da semana levada ao mês: 5 vezes por semana dão de 20 a 22. No
  primeiro mês do hábito, ela conta só do dia em que ele começou, mas não fica abaixo
  da meta da semana, enquanto ela couber nos dias que restam.
- A saudação muda em 30%, 60%, 90% e 100% da meta, e a frase segue a imagem do hábito
  (treino, leitura, música…). Quando os 100% não cabem mais no mês, ela diz até onde
  ainda dá para chegar.
- Não deu para fazer, e não foi por você (faltou luz, o treino foi suspenso)?
  **Justificar**, no painel ou na lista do dia, guarda o motivo e os dias, inclusive os
  que ainda não chegaram. Cada dia tem no máximo uma justificativa por hábito.
- Dia justificado não conta como feito: ele **cobre a vez que faltou** para a meta, só até
  completar a da semana em que caiu. Com 2 treinos feitos e 4 dias suspensos, uma meta de
  5 fica em "2 de 5, meta mantida". O mesmo vale para a meta do mês. Dia feito é só
  feito, mesmo dentro de uma justificativa.
- O painel conta os dias justificados do mês, e o calendário mostra neles o carimbo
  vazio, com o sinal de pausa.
- Ao justificar, o app pergunta **"Trocou por algo?"**: não teve muay thai, mas foi à
  academia. A janela oferece os outros hábitos da pessoa (os do mesmo assunto primeiro),
  atividades parecidas conforme a imagem do hábito e um campo para escrever outra. Dá para
  responder por vários dias de uma vez: os que já chegaram, do mês mostrado e do atual.
- Trocar por outro hábito marca também esse hábito como feito no dia. Desfazer a troca não
  o desmarca: ele pode ter sido feito de todo jeito.
- A troca não muda a conta: o dia já cobria a meta, e as vezes feitas não sobem. Ela dá
  nome ao dia ("Trocado por academia"), tem o próprio sinal no calendário (duas setas) e
  um contador ao lado do de dias justificados.
- Quem não respondeu na hora acha "Trocou por algo?" no painel e na lista do dia.
- O painel mostra a **sequência**: quantas semanas seguidas a meta foi batida e, se já foi
  maior, o recorde. Semana mantida por justificativa não quebra a sequência nem soma. A
  semana de hoje entra quando a meta é batida; antes disso, não quebra nada.
- A "Visão do ano" mostra, por hábito, a data de criação, as vezes em cada mês,
  no ano e no total. Marcar um dia de antes da criação também conta. As barras
  têm a mesma escala (31 dias) em todos os hábitos.
  Embaixo de cada mês ficam os dias justificados e as trocas, com os sinais do calendário.
- Mudar a meta vale **desta semana em diante**: as que já passaram ficam com a meta que
  tinham, na lista do dia, na sequência e na conta do mês. Num hábito criado nesta semana, é
  uma correção, e vale para todos os dias.
- Parou com um hábito? **Arquivar**, na janela de editar, tira-o do painel, do calendário
  (também dos meses passados) e das opções de troca, sem apagar nada. Ele continua na "Visão
  do ano", no fim da página, com o botão de reativar. Criar outro com o mesmo nome também
  oferece reativá-lo. As semanas em que ficou arquivado contam como paradas: para uma pausa
  curta, justifique.
- Excluir um hábito apaga também os dias marcados, as justificativas e as trocas dele. Se
  ele foi a troca de outro, o nome dele continua lá.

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
| GET    | `/habits`                  | sessão  | Hábitos do usuário, com as metas de antes (`pastGoals`) e os arquivados (`archivedAt`) |
| POST   | `/habits`                  | sessão  | Cria (`name`, `weeklyGoal` de 1 a 7, `color` e, opcional, `icon`) |
| PATCH  | `/habits/:id`              | sessão  | Altera qualquer um dos campos (`icon: null` tira a imagem). Uma meta nova vale da semana de `today`, o dia da pessoa, em diante |
| DELETE | `/habits/:id`              | sessão  | Exclui o hábito, as marcas e as justificativas       |
| PUT    | `/habits/:id/archive`      | sessão  | Arquiva (repetir mantém a data da primeira vez)      |
| DELETE | `/habits/:id/archive`      | sessão  | Reativa                                              |
| GET    | `/habits/history`          | sessão  | Data de criação e todos os dias feitos (`AAAA-MM-DD`) de cada hábito |
| PUT    | `/habits/:id/checks/:date` | sessão  | Marca o dia (repetir não duplica)                    |
| DELETE | `/habits/:id/checks/:date` | sessão  | Desmarca o dia                                       |
| GET    | `/habits/excuses`          | sessão  | Justificativas de todos os hábitos, com as trocas    |
| POST   | `/habits/:id/excuses`      | sessão  | Justifica os dias de `from` a `to`, com o motivo (`reason`, até 140 letras). 409 se algum já tiver justificativa |
| PUT    | `/habits/:id/excuses/:excuseId` | sessão | Muda o motivo e os dias; apaga as trocas dos que saíram |
| PUT    | `/habits/:id/excuses/:excuseId/swaps` | sessão | O que foi feito no lugar nos dias de `dates`: `activity` (até 60 letras) ou `otherHabitId`, que também fica marcado. Sem nenhum, desfaz |
| DELETE | `/habits/:id/excuses/:excuseId` | sessão | Exclui a justificativa e as trocas               |

## Banco de dados

O schema muda só por migrations (o `synchronize` fica desligado). Depois de
alterar uma entidade:

```bash
cd backend
npm run migration:generate -- src/database/migrations/NomeDaMudanca
```

### Cópia de segurança

Com o app no Docker, o serviço `backup` faz uma cópia do banco por dia, na pasta
`BACKUP_DIR` do `.env` (padrão `~/Backups/habits`). De preferência, **em outro disco**.

- **Quando:** no primeiro minuto do dia ou, com o computador desligado, assim que o Docker
  voltar. Cada cópia só vale depois de abrir num PostgreSQL descartável.
- **Quantas ficam:** as últimas 14 (`BACKUP_KEEP`) e a primeira de cada mês, para sempre.
- **O que tem:** tudo, menos as sessões, que levam tokens da Central. O arquivo não é
  cifrado, e tem os dados de todos os usuários.
- **Está em dia?** `docker ps` mostra `habits-backup` como `healthy`. Se aparecer
  `unhealthy`, não há cópia de hoje nem de ontem: veja o motivo em
  `docker compose logs backup`.

```bash
npm run db:backup        # faz uma cópia agora, que nunca é apagada sozinha
npm run db:backups       # mostra as cópias
```

Para restaurar, com o nome como aparece na lista:

```bash
docker compose stop backend
docker compose exec backup backup.sh restore habits-2027-01-01.dump
docker compose start backend
```

O banco volta a ser o da cópia, e todos entram de novo. O que havia nele antes vira outra
cópia, `...-antes-de-restaurar.dump`, para desfazer do mesmo jeito. Se o volume foi
apagado, rode `docker compose up -d` primeiro. Se o computador quebrou, instale o app em
outro e ponha o arquivo na pasta `BACKUP_DIR` dele.

## Testes

```bash
npm run lint
npm test               # unitários do backend e testes do frontend
npm run test:e2e       # API de ponta a ponta (precisa do banco: npm run db:up)
npm run test:backup    # cópia e restauração, num banco descartável (Docker; no Windows, pelo Git Bash)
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
