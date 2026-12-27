---
data: 2026-12-26
area: ferramentas
arquivos: [.github/workflows/ci.yml]
status: ativa
---

# O teste de fumaça do CI esperava a resposta errada

**Sintoma:** o passo novo do CI esperava 400 para um aviso de saída falso, e a API
respondeu 503. Visto ao rodar o passo aqui, antes de enviar.

**Causa:** no CI não há Central. Sem as chaves públicas dela, a API não consegue
dizer que a assinatura é falsa: responde que não pôde conferir (503). O 400 só
existe com a Central no ar, e os e2e já cobrem esse caso.

**Correção:** o passo espera 503, que ainda prova o que importa ali: a rota passa
pelo nginx e pela proteção contra CSRF, e o aviso não é aceito.

**Como evitar:** ao mudar o teste de fumaça, rode o trecho do `ci.yml` contra os
containers daqui, com as variáveis do job (`CENTRAL_ISSUER` num endereço em que
nada responde), e suba de novo com o `.env` normal.

**Ocorrências:** 2026-12-26 (login pela Central).
