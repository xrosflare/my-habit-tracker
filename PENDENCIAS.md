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

- [ ] **Dica (`title`) nos campos, botões e ícones** (frontend). Só as opções de
  imagem e de cor do hábito têm. Faltam os demais botões e links, os campos do
  hábito e os ícones que informam algo (lâmpada, carimbo, marca de feito), com um
  teste que acuse o que ficar sem. Sem a dica, quem usa o mouse não descobre o que
  um ícone faz. Em `src/components`, `src/habits`, `src/pages` e `src/toast`.
  *Origem:* regra nova das dicas (2026-12-26).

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
