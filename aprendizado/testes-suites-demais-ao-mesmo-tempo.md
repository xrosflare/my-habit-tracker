---
data: 2026-12-31
area: testes
arquivos: [backend/vitest.config.e2e.ts, frontend/vite.config.ts]
status: ativa
---

# Três suítes ao mesmo tempo, com o Docker no ar, estouraram o tempo

**Sintoma:** lint, unitários e e2e do backend, disparados juntos logo depois de gerar uma
migration, não acabaram em 115 s. Nada falhou: terminaram verdes pouco depois.

**Causa:** o Vitest abre um processo por núcleo em cada suíte. Com os containers dos três apps
no ar, o computador ficou com a CPU em 100% e 1,5 GB de memória livre.

**Correção:** no máximo duas suítes por vez, com `--maxWorkers` de 2 a 4. Nenhuma voltou a estourar.

**Como evitar:** para ganhar tempo, rode um lado do backend e um do frontend juntos, com
`--maxWorkers`. Antes de culpar o teste por um tempo estourado, veja a CPU e a memória.

**Ocorrências:** 2026-12-31 (histórico da meta).
