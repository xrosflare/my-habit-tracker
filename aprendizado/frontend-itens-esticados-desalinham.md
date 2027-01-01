---
data: 2026-12-31
area: frontend
arquivos: [frontend/src/habits/YearBars.module.css]
status: ativa
---

# Um item mais alto desceu o nome dos outros meses

**Sintoma:** na visão do ano, "jan" ficava mais baixo que "fev" quando só fevereiro tinha dias
justificados. Testes, medição de rolagem e de sobreposição passaram: só a foto mostrou.

**Causa:** os itens de uma grade têm a altura do maior. Cada mês era também uma grade, e a
sobra de altura é dividida entre as linhas dele (`align-content: normal` estica). Com menos
linhas, a do nome crescia mais, e o texto mudava de lugar.

**Correção:** `align-content: start` no mês. O roteiro de navegador passou a comparar o topo
do nome dos doze meses.

**Como evitar:** acrescentou algo que só alguns itens da fileira têm? Fixe o alinhamento
(`align-content: start`) e olhe a foto de uma fileira misturada, com e sem o acréscimo.

**Ocorrências:** 2026-12-31 (justificativas na visão do ano).
