---
data: 2026-12-27
area: ferramentas
arquivos: [backend/test/dev.e2e-spec.ts]
status: ativa
---

# O `patch` de outro projeto entrou no lugar errado, sem aviso

**Sintoma:** depois de trazer uma mudança do Filmes Assistidos com `patch -F3`, o e2e
falhou com "Calling the test function inside another test function is not allowed". Os
tipos, o lint e o prettier tinham passado.

**Causa:** com tolerância (`fuzz`), o `patch` aceita um contexto só parecido. O teste novo
foi parar dentro de outro teste, num ponto em que o arquivo continuava válido.

**Correção:** o teste voltou ao nível do `describe`.

**Como evitar:** os apps são parecidos, não iguais. Aplique sem tolerância (`-F0`) e faça à
mão o que for recusado, ou leia o `git diff` inteiro onde o `patch` disser "fuzz".

**Ocorrências:** 2026-12-27 (acesso pela rede local).
