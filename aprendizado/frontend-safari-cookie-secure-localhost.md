---
data: 2026-12-26
area: frontend
arquivos: [backend/src/auth/session-auth.provider.ts]
status: ativa
---

# No motor do Safari, a sessão não se mantém em http://localhost

**Sintoma:** no WebKit do Playwright, escolher um usuário em
`http://localhost:8090` não mostra erro na entrada, mas as chamadas seguintes
respondem 401 e o calendário nunca carrega. No Chrome e no Firefox funciona.

**Causa:** o cookie `__Host-habits_sid` é `Secure`. O Chrome e o Firefox tratam
`localhost` como lugar seguro e guardam o cookie mesmo sem HTTPS; o WebKit não
guarda. O app está certo: com HTTPS, funciona igual nos três.

**Correção:** nenhuma no código. O teste no WebKit passou a usar um proxy HTTPS
local na frente do site.

**Como evitar:** para testar no Safari ou no WebKit, sirva o site por HTTPS. Não
tire o `Secure` nem o prefixo `__Host-` do cookie para "funcionar" no localhost.

**Ocorrências:** 2026-12-26 (primeira conferência em vários navegadores).
