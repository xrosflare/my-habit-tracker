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

- [ ] **Login pela Central App** (backend, frontend). Parado por decisão do
  autor até o app funcionar como deveria. Depende do provedor de login da
  Central, que ainda não existe (passos 2 a 6 de "O que falta na Central", no
  `INTEGRACAO.md` de lá). Já decidido: sem conta na Central o app não abre e
  manda para o login dela, e só entra quem o administrador liberar. Aqui, trocar
  `POST /auth/dev-login` e a `ChooseUserPage` pelo fluxo OpenID Connect, ligar
  `users` ao `sub` da Central (hoje a tabela só tem nome e `username`), receber
  o aviso de saída e revalidar a sessão a cada 5 minutos. *Origem:* criação do
  projeto (2026-12-26).

## Média

- [ ] **Backup do banco** (infra). O volume `habits_pgdata` é a única cópia dos
  dados. A Central tem a mesma pendência: vale uma rotina de `pg_dump` só para
  as duas. *Origem:* criação do projeto (2026-12-26).

- [ ] **Conferência nos navegadores automatizada** (frontend, CI). Chrome, Firefox
  e WebKit, de 280 px a 4K, são conferidos com um roteiro do Playwright que não
  está no repositório: nada no CI acusa uma tela quebrada num deles. Criar os
  testes no projeto e um job no `ci.yml`, com HTTPS para o WebKit. *Origem:*
  imagem do hábito (2026-12-26).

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
