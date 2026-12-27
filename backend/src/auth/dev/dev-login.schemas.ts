import { z } from 'zod';

export const devLoginSchema = z.object({
  userId: z.uuid({ error: 'Escolha um dos usuários da lista' }),
});
export type DevLoginDto = z.infer<typeof devLoginSchema>;
