---
data: 2026-12-31
area: backend
arquivos: [backend/src/database/database.options.ts, backend/src/habits/habit-past-goal.entity.ts]
status: ativa
---

# Entidade nova fora da lista do banco: os tipos passam, a migration não sai

**Sintoma:** com a entidade `HabitPastGoal` criada e ligada ao `Habit`, o `tsc` passou, e o
`npm run migration:generate` parou em `DataSource.buildMetadatas`, sem gerar o arquivo.

**Causa:** as entidades são listadas à mão em `buildDataSourceOptions`, que a API e a CLI do
TypeORM dividem. A relação apontava para uma classe que o TypeORM não conhecia. O
`TypeOrmModule.forFeature` só é preciso para injetar o repositório, e não substitui a lista.

**Correção:** `HabitPastGoal` entrou em `entities`, e a migration saiu.

**Como evitar:** criou uma entidade, ponha-a em `database.options.ts` no mesmo passo, antes de
gerar a migration. Sem isso a API também não sobe: o e2e acusa, os unitários não.

**Ocorrências:** 2026-12-31 (histórico da meta).
