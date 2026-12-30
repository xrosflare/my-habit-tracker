---
data: 2026-12-29
area: frontend
arquivos: [frontend/src/habits/monthGoal.ts]
status: ativa
---

# A meta proporcional dava 100% antes da hora

**Sintoma:** um hábito de 3 vezes por semana, começado no dia 28 e feito em 28 e 29
de dezembro, aparecia com a meta do mês batida.

**Causa:** no primeiro mês, a meta é proporcional aos dias que restam. Com 4 dias,
3 × 4 ÷ 7 = 1,7, arredondado para 2. A proporção é uma média: em menos de uma semana,
ela pede menos do que a própria meta da semana. Os testes só cobriam o mês cheio, um
trecho de 7 dias ou mais e o último dia.

**Correção:** a meta do mês não fica abaixo da meta da semana, enquanto ela couber nos
dias que restam (`Math.min(weeklyGoal, days)`).

**Como evitar:** numa conta proporcional com arredondamento, monte a tabela dos casos
pequenos (de 1 a 6 dias, com cada meta de 1 a 7) e veja se cada linha faz sentido para
quem usa. Mês cheio certo não prova trecho curto certo.

**Ocorrências:** 2026-12-29 (visto por quem usa o app).
