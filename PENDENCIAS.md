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

- [ ] **Cores de hábito parecidas para quem é daltônico** (frontend). O teste da
  paleta reprovou nos dois temas: cinza com rosa e com turquesa no claro, cinza
  com turquesa e roxo com azul no escuro. Onde há a inicial ou o nome, não
  atrapalha; no calendário do celular o carimbo vira um ponto sem letra e a cor
  é a única pista. Trocar os tons de `--habit-*` em `index.css` ou dar outra
  marca ao ponto. *Origem:* visão do ano (2026-12-26).

## Baixa

- [ ] **Histórico da meta** (backend). Mudar a meta de um hábito muda também a
  leitura das semanas passadas: "3 de 3" vira "3 de 5". Só importa quando houver
  relatório de semanas anteriores. Em `habits.weekly_goal`. *Origem:* criação do
  projeto (2026-12-26).
