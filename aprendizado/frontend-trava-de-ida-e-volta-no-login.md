---
data: 2026-12-26
area: frontend
arquivos: [frontend/src/auth/central.ts, frontend/src/auth/AuthProvider.tsx]
status: ativa
---

# Trava de ida e volta no login acusava quem só voltou rápido

**Sintoma:** quem parou na tela "sem acesso" da Central e abriu o app de novo em
seguida via "o navegador não guardou a sua entrada", o que era falso. Apareceu no
teste nos navegadores.

**Causa:** sem sessão, o app manda para a Central, e ela devolve na hora quem já
entrou. Se o navegador recusar o cookie, isso vira uma ida e volta sem fim. A trava
guardava no `sessionStorage` a hora da ida e acusava a volta em menos de 10
segundos. Mas voltar rápido também é o que faz quem desistiu, apertou Voltar ou
digitou o endereço de novo. E, com os cookies bloqueados, ler o `sessionStorage`
lança erro.

**Correção:** a página de volta leva a marca `#entrou`. A API só devolve esse
endereço depois de abrir a sessão: chegar com a marca e sem sessão é mesmo cookie
recusado. Com a sessão aberta, a marca sai do endereço.

**Como evitar:** para saber de onde a pessoa veio, use algo que só aquele caminho
produz, não a hora. E percorra também os caminhos de quem desiste no meio.

**Ocorrências:** 2026-12-26 (login pela Central).
