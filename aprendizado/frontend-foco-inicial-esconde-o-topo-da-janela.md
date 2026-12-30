---
data: 2026-12-29
area: frontend
arquivos: [frontend/src/habits/HabitDialog.tsx, frontend/src/components/Dialog.tsx]
status: ativa
---

# O foco inicial escondia o que estava no topo da janela

**Sintoma:** a saudação, no topo da janela de edição, abria cortada ou fora da vista
em 280 e 320 px. No computador, aparecia inteira.

**Causa:** o campo do nome tinha `data-autofocus`. Focar um campo rola o corpo da
janela até ele, e o que está acima some quando a janela é baixa. Num celular, o
teclado ainda subiria por cima do resto.

**Correção:** ao editar, o nome não recebe mais o foco, e a janela abre no topo. Num
hábito novo, em que não há saudação, o foco continua nele.

**Como evitar:** ao pôr algo acima de um campo com `data-autofocus`, confira a janela
recém-aberta em 280 e 320 px, com 568 px de altura, e meça se o bloco está dentro da
área que rola. O jsdom não rola nada: só o navegador mostra.

**Ocorrências:** 2026-12-29 (incentivo ao editar um hábito).
