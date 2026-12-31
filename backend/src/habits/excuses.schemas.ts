import { z } from 'zod';
import { REASON_LIMIT } from './habit-excuse.entity.js';
import { calendarDate, DAY_MS } from './habits.schemas.js';

/** Maior período de uma justificativa: um ano. Mais que isso costuma ser o ano digitado errado. */
export const MAX_EXCUSE_DAYS = 366;

/** Criar e alterar pedem tudo: as duas datas só fazem sentido juntas. */
export const excuseSchema = z
  .object({
    reason: z
      .string({ error: 'Diga o que aconteceu' })
      .trim()
      .min(1, 'Diga o que aconteceu')
      .max(
        REASON_LIMIT,
        `O motivo deve ter no máximo ${REASON_LIMIT} caracteres`,
      ),
    from: calendarDate,
    to: calendarDate,
  })
  .refine(({ from, to }) => from <= to, {
    path: ['to'],
    error: 'O último dia não pode ser antes do primeiro',
  })
  .refine(
    ({ from, to }) =>
      Date.parse(to) - Date.parse(from) < MAX_EXCUSE_DAYS * DAY_MS,
    {
      path: ['to'],
      error: `Uma justificativa vale por no máximo ${MAX_EXCUSE_DAYS} dias`,
    },
  );
export type ExcuseDto = z.infer<typeof excuseSchema>;
