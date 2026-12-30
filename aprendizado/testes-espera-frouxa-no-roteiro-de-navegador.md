---
data: 2026-12-29
area: testes
arquivos: [frontend/src/habits/useHabitCalendar.ts, frontend/src/habits/WeekPanel.tsx]
status: ativa
---

# O roteiro de navegador seguia antes da hora e acusava a tela

**Sintoma:** na conferência com o Playwright, só no WebKit e só às vezes, a linha
do hábito recém-marcado ainda dizia "Marcando…" e o carimbo de hoje aparecia sem
a contagem ("feito em 29 de dezembro").

**Causa:** duas esperas aceitavam a coisa errada como sinal de pronto:

- o texto "1 vez em dezembro" já existia na linha de outro hábito;
- o dia que começa com "20 de" também existe em novembro. O roteiro seguia com
  dezembro ainda carregando, quando a dica esconde o número de propósito.

O WebKit é o mais lento dos três, por isso só ele mostrava. Com a resposta da API
atrasada em 1,5 s, o mesmo aconteceu sempre, e o número apareceu quando ela chegou.

**Correção:** esperar pelo estado do próprio item (`aria-checked` na linha daquele
hábito) e pelo dia com o mês escrito ("20 de dezembro").

**Como evitar:** num roteiro, espere por algo que só existe depois da ação, no item
em que ela aconteceu. Falha intermitente não se resolve repetindo: atrase a resposta
da API (`page.route`) e veja se ela passa a acontecer sempre. No WebKit, duas
janelas ao mesmo tempo no mesmo navegador também travaram um clique ("waiting for
element to be stable"); um tema por vez, passou.

**Ocorrências:** 2026-12-29 (contador do mês).
