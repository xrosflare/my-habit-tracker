import { z } from 'zod';
import { idParam } from '../common/schemas.js';
import { REASON_LIMIT } from './habit-excuse.entity.js';
import { ACTIVITY_LIMIT } from './habit-swap.entity.js';
import { calendarDate, checkDateParam, DAY_MS } from './habits.schemas.js';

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

/**
 * A troca de um ou mais dias da justificativa: por uma atividade escrita ou por outro
 * hábito da pessoa. Sem nenhum dos dois, desfaz a troca desses dias.
 */
export const swapsSchema = z
  .object({
    dates: z
      .array(checkDateParam, { error: 'Escolha pelo menos um dia' })
      .min(1, 'Escolha pelo menos um dia')
      .max(MAX_EXCUSE_DAYS)
      .transform((dates) => [...new Set(dates)]),
    activity: z
      .string()
      .trim()
      .min(1, 'Diga o que você fez no lugar')
      .max(
        ACTIVITY_LIMIT,
        `A atividade deve ter no máximo ${ACTIVITY_LIMIT} caracteres`,
      )
      .nullish(),
    otherHabitId: idParam.nullish(),
  })
  .refine(({ activity, otherHabitId }) => !activity || !otherHabitId, {
    path: ['activity'],
    error: 'Escolha um hábito ou escreva a atividade, não os dois',
  });
export type SwapsDto = z.infer<typeof swapsSchema>;
