---
data: 2026-12-30
area: testes
arquivos: [frontend/src/toast/ToastProvider.tsx, frontend/src/components/Dialog.tsx]
status: ativa
---

# `elementFromPoint` diz que o aviso está por baixo da janela, e não está

**Sintoma:** no roteiro de navegador, `document.elementFromPoint` no meio do aviso
devolvia a janela aberta, nos três navegadores. Parecia que o aviso tinha ficado
escondido atrás dela.

**Causa:** com uma janela modal aberta, o resto da página fica inerte, inclusive o que
está por cima dela na camada do topo. `elementFromPoint` pula o que é inerte: ele
responde quem recebe o clique, não quem aparece.

**Correção:** nenhuma no app. O roteiro passou a conferir isso por foto.

**Como evitar:** para saber o que está à vista com uma janela aberta, olhe a foto. Use
`elementFromPoint` só para saber se dá para clicar.

**Ocorrências:** 2026-12-30.
