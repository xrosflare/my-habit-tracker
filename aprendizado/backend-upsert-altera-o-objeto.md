---
data: 2026-12-26
area: backend
arquivos: [backend/src/users/users.service.ts, backend/src/auth/dev/dev-users.ts]
status: ativa
---

# O `upsert` do TypeORM escreve no objeto que recebe

**Sintoma:** no e2e do modo DEV, o usuário fictício vindo da constante `DEV_USERS`
apareceu com um `createdAt` que ninguém colocou lá.

**Causa:** depois de gravar, `repository.upsert(objeto)` copia para o próprio
objeto as colunas que o banco gerou (`created_at`). Com uma constante, a lista fica
alterada até a API reiniciar. O `as const` só protege no TypeScript.

**Correção:** `UsersService.saveOnLogin` grava uma cópia (`{ ...user }`). O
`dev.e2e-spec.ts` compara a resposta com a constante e cobre o caso.

**Como evitar:** ao gravar com `upsert`, `insert` ou `save` um objeto que continua
sendo usado depois (constante, cache, entrada de outra função), passe uma cópia.

**Ocorrências:** 2026-12-26 (modo DEV).
