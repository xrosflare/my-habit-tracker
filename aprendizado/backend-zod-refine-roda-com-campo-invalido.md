---
data: 2026-12-30
area: backend
arquivos: [backend/src/habits/habits.schemas.ts, backend/src/habits/excuses.schemas.ts]
status: ativa
---

# O `refine` do objeto roda mesmo com um campo no formato errado

**Sintoma:** com `from: '30/12/2026'`, a API respondia três mensagens: a do formato e
mais duas sem sentido, "O último dia não pode ser antes do primeiro" e "no máximo 366
dias".

**Causa:** no Zod 4, um erro de **formato** (`z.iso.date`, `z.email`, `z.uuid`) não
interrompe a validação: o valor segue como texto, e os `refine` do objeto comparam o
que não é data. Só um erro de **tipo** (campo ausente, número no lugar de texto) para
tudo. O mesmo defeito já existia no `checksQuerySchema`.

**Correção:** `abort: true` no `calendarDate`. Com a data errada, as regras que
comparam as duas datas nem rodam.

**Como evitar:** campo com formato que um `refine` do objeto vai usar leva `abort:
true`. No teste, espere a lista exata de mensagens (`toEqual`), não que ela contenha
uma (`toContain`): foi o que acusou.

**Ocorrências:** 2026-12-30.
