import { z } from 'zod';

/** Corpo do aviso de saída da Central (formulário, como manda o protocolo). */
export const backchannelLogoutSchema = z.object({
  logout_token: z.string().min(1, 'Falta o logout_token'),
});
export type BackchannelLogoutDto = z.infer<typeof backchannelLogoutSchema>;
