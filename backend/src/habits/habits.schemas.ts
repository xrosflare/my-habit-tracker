import { z } from 'zod';
import { HABIT_COLORS, HABIT_ICONS } from './habit.entity.js';

const WEEKLY_GOAL = 'A meta deve ser de 1 a 7 vezes por semana';

export const createHabitSchema = z.object({
  name: z
    .string({ error: 'Informe o nome do hábito' })
    .trim()
    .min(1, 'Informe o nome do hábito')
    .max(60, 'O nome do hábito deve ter no máximo 60 caracteres'),
  weeklyGoal: z
    .int({ error: WEEKLY_GOAL })
    .min(1, WEEKLY_GOAL)
    .max(7, WEEKLY_GOAL),
  color: z.enum(HABIT_COLORS, { error: 'Escolha uma das cores da lista' }),
  // Opcional e sem `.default(null)`: no PATCH, o padrão apagaria a imagem de
  // quem só mudou outro campo.
  icon: z
    .enum(HABIT_ICONS, { error: 'Escolha uma das imagens da lista' })
    .nullish(),
});
export type CreateHabitDto = z.infer<typeof createHabitSchema>;

export const DAY_MS = 86_400_000;

/** `abort`: com a data errada, as regras que comparam as duas datas nem rodam. */
export const calendarDate = z.iso.date({
  error: 'Informe a data como AAAA-MM-DD',
  abort: true,
});

/**
 * Dia a marcar: hoje ou antes. O servidor está em UTC e não sabe o fuso da
 * pessoa, então aceita até o dia seguinte em UTC (onde já é amanhã, a leste).
 * O bloqueio exato, pelo relógio da pessoa, é do frontend.
 */
export const checkDateParam = calendarDate.refine(
  (date) => Date.parse(date) <= Date.now() + DAY_MS,
  'Não dá para marcar um dia que ainda não chegou',
);

/**
 * O hoje da pessoa, que decide em que semana uma meta nova começa. O servidor não
 * sabe o fuso dela: confere só se é hoje em algum lugar do mundo.
 */
const todayField = calendarDate.refine((date) => {
  const age = Date.now() - Date.parse(date);
  return age >= -DAY_MS && age < 2 * DAY_MS;
}, 'A data deste aparelho não confere com a do servidor. Acerte o relógio e tente de novo');

export const updateHabitSchema = createHabitSchema
  .partial()
  .extend({ today: todayField.optional() });
export type UpdateHabitDto = z.infer<typeof updateHabitSchema>;

/** Maior intervalo por consulta: um mês e as semanas nas pontas, com folga. */
export const MAX_RANGE_DAYS = 62;

export const checksQuerySchema = z
  .object({ from: calendarDate, to: calendarDate })
  .refine(({ from, to }) => from <= to, {
    path: ['to'],
    error: 'A data final deve ser igual ou posterior à inicial',
  })
  .refine(
    ({ from, to }) =>
      Date.parse(to) - Date.parse(from) < MAX_RANGE_DAYS * DAY_MS,
    {
      path: ['to'],
      error: `Consulte no máximo ${MAX_RANGE_DAYS} dias por vez`,
    },
  );
export type ChecksQuery = z.infer<typeof checksQuerySchema>;
