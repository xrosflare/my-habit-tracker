---
data: 2026-12-26
area: frontend
arquivos: [frontend/src/habits/YearBars.tsx, frontend/src/habits/MonthSheet.module.css]
status: ativa
---

# Textos colados em telas de 280 px passavam na medição

**Sintoma:** em 280 px de largura, os nomes dos meses da visão do ano viravam
"marabrmaijun". A medição automática (rolagem lateral, elementos fora da tela)
dizia que estava tudo certo. Em 320 px, o traço de feito passava 2 px da borda
do dia.

**Causa:** as doze colunas dividem a largura por igual, e o texto centralizado
que não cabe invade a coluna vizinha sem criar rolagem. A tela só tinha sido
conferida a partir de 360 px.

**Correção:** abaixo de `19rem` fica só a primeira letra do mês (o nome inteiro
continua para leitores de tela), e os carimbos do dia recuam 2 px no celular.

**Como evitar:** em grade de colunas iguais, meça o texto contra a coluna, não
só contra a tela, e olhe a foto da menor largura (280 px).

**Ocorrências:** 2026-12-26 (primeira conferência em vários navegadores).
