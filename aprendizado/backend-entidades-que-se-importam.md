---
data: 2026-12-30
area: backend
arquivos: [backend/src/habits/habit-swap.entity.ts, backend/src/habits/habit-excuse.entity.ts]
status: ativa
---

# Duas entidades que se importam derrubam a API ao subir

**Sintoma:** `Cannot access 'HabitExcuse' before initialization` ao gerar a migration. O
`tsc`, o lint e o build tinham passado.

**Causa:** a justificativa aponta para as trocas (`@OneToMany`) e a troca aponta para a
justificativa (`@ManyToOne`): os dois arquivos se importam. Com `emitDecoratorMetadata`, o
TypeScript escreve a classe do campo no código gerado, fora da função `() => HabitExcuse`.
No ESM, um dos dois arquivos roda primeiro, e a classe do outro ainda não existe.

**Correção:** `excuse: Relation<HabitExcuse>`, com `type Relation` do `typeorm`. O tipo
continua o mesmo, e a classe deixa de ir para o código gerado.

**Como evitar:** numa relação declarada dos dois lados, use `Relation<>` no lado que
aponta para um só. Se ninguém precisa do caminho de volta, declare um lado só, como
`HabitCheck`. Depois de mexer em entidade, rode algo que carregue o build (migration ou
e2e): tipos e lint não acusam.

**Ocorrências:** 2026-12-30.
