# Pendências

O que falta e foi percebido durante outras tarefas. Não é o roteiro do produto:
é o que ficou para trás, anotado para não se perder.

## Como usar

- Percebeu algo que falta enquanto fazia outra tarefa? Não desvie: anote aqui e
  siga. Só resolva na hora se a tarefa atual depender disso.
- Cada item diz o que falta, a área, por que importa, onde está no código e de
  onde veio (tarefa e data).
- Item resolvido sai da lista no mesmo PR que o resolve.

## Alta

Nada pendente.

## Média

- [ ] **Backup do banco** (infra). O volume `habits_pgdata` é a única cópia dos
  dados. A Central tem a mesma pendência: vale uma rotina de `pg_dump` só para
  as duas. *Origem:* criação do projeto (2026-12-26).

- [ ] **Conferência nos navegadores automatizada** (frontend, CI). Chrome, Firefox
  e WebKit, de 280 px a 4K, são conferidos com um roteiro do Playwright que não
  está no repositório: nada no CI acusa uma tela quebrada num deles. Criar os
  testes no projeto e um job no `ci.yml`, com HTTPS para o WebKit. *Origem:*
  imagem do hábito (2026-12-26).

- [ ] **Dados de quem foi excluído na Central** (backend). A Central avisa que o
  login acabou, mas não que a conta foi apagada: os hábitos dessa pessoa ficam
  no banco sem dono que entre. Vale decidir por quanto tempo guardar e como
  apagar. Em `users`, ligada ao `sub`. *Origem:* login pela Central (2026-12-26).

## Baixa

- [ ] **Telas muito largas** (frontend). O conteúdo para em 84rem (1344 px): num
  monitor 4K sem ampliação do sistema, ocupa pouco mais de um terço da largura
  e fica pequeno. Nada quebra, mas dá para crescer a letra e a folha a partir de
  2560 px. Em `AppShell`, `CalendarPage` e `YearPage`. *Origem:* imagem do hábito
  (2026-12-26).
- [ ] **Histórico da meta** (backend). Mudar a meta de um hábito muda também a
  leitura das semanas passadas: "3 de 3" vira "3 de 5". Só importa quando houver
  relatório de semanas anteriores. Em `habits.weekly_goal`. *Origem:* criação do
  projeto (2026-12-26).
- [ ] **`VITE_API_URL` sem uso** (frontend). Com o login pela Central, a API
  precisa estar no endereço do site (`APP_URL`), então a variável só serve vazia.
  Tirar do `client.ts`, do `Dockerfile`, do `docker-compose.yml` e dos
  `.env.example`. *Origem:* login pela Central (2026-12-26).
- [ ] **`APP_ENV` no contrato da Central** (documentação, no repositório da
  Central). O `INTEGRACAO.md` lista as variáveis de cada aplicação integrada e diz
  que os dados da Central são obrigatórios; falta dizer que só com `APP_ENV=PROD`.
  *Origem:* modo DEV (2026-12-26).
- [ ] **Pergunta cortada ao girar o celular, no Safari** (frontend). Com a janela
  do hábito aberta, estreitar a tela não quebra de novo o `<legend>`: "Quantas
  vezes por semana você pretende fazer?" passa da borda em até 390 px. Aberta já
  no tamanho certo, sai direito. Visto no WebKit do Playwright; falta conferir num
  iPhone. Em `HabitDialog.tsx`. *Origem:* dicas nos botões (2026-12-26).
- [ ] **Aviso em cima do campo com erro, no celular** (frontend). Em telas
  estreitas, o aviso vermelho aparece sobre a janela do hábito e cobre o campo e a
  mensagem ao lado dele por 8 s, ou até ser fechado. Vale mostrar o aviso embaixo
  quando houver uma janela aberta. Em `Toaster.module.css`. *Origem:* limite do nome
  (2026-12-26).
- [ ] **Justificativas na visão do ano** (frontend, backend). O ano mostra só as vezes
  feitas: um mês com treino suspenso parece um mês fraco. Mostrar os dias justificados
  e as trocas ao lado, em `YearPage`. *Origem:* justificativas (2026-12-30).
- [ ] **Campo de data no Safari de verdade** (frontend). O WebKit do Playwright no
  Windows mostra `2026-12-30` numa caixa de texto, sem o calendário que o Safari abre.
  Conferir num iPhone a escolha dos dias, em `ExcuseDialog.tsx`. *Origem:*
  justificativas (2026-12-30).
- [ ] **Rede local num aparelho de verdade** (frontend, infra). O acesso pelo IP foi
  testado neste computador, no Chrome, no Firefox e no WebKit do Playwright. Falta
  instalar o certificado num iPhone e num Android e percorrer o app.
  *Origem:* acesso pela rede local (2026-12-27).
