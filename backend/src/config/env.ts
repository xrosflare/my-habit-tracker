import { z } from 'zod';

const csv = z.string().transform((value) =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean),
);

const DURATION_UNITS = {
  s: 1_000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
  w: 604_800_000,
} as const;
type DurationUnit = keyof typeof DURATION_UNITS;
export type DurationText = `${number}${DurationUnit}`;

/** Duração como `30m`, `2h` ou `7d`, no formato que o @nestjs/authentication aceita. */
const duration = (name: string) =>
  z
    .string()
    .regex(/^[1-9]\d*[smhdw]$/, `${name} deve ser como 30m, 2h ou 7d`)
    .transform((value) => value as DurationText);

/** Milissegundos de uma duração já validada (`2h` → 7_200_000). */
export function durationToMs(value: DurationText): number {
  const unit = value.slice(-1) as DurationUnit;
  return Number(value.slice(0, -1)) * DURATION_UNITS[unit];
}

/** O pacote grava o último uso da sessão no máximo uma vez por minuto. */
const SESSION_TOUCH_INTERVAL_MS = 60_000;

/**
 * Variáveis de ambiente validadas na inicialização: a aplicação não sobe com
 * configuração faltando ou inválida.
 */
const baseEnvSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(3010),
  CORS_ORIGINS: csv.default(['http://localhost:5183']),
  TRUST_PROXY: z.stringbool().default(false),

  DB_HOST: z.string().min(1).default('localhost'),
  DB_PORT: z.coerce.number().int().positive().default(5442),
  DB_USER: z.string().min(1),
  DB_PASSWORD: z.string().min(1),
  DB_NAME: z.string().min(1),
  DB_SSL: z.stringbool().default(false),

  /** Tempo sem uso que encerra a sessão: cada requisição renova o prazo. */
  SESSION_IDLE_TTL: duration('SESSION_IDLE_TTL').default('2h'),
  /** Validade máxima da sessão, mesmo em uso. */
  SESSION_ABSOLUTE_TTL: duration('SESSION_ABSOLUTE_TTL').default('12h'),

  THROTTLE_LIMIT: z.coerce.number().int().positive().default(100),

  /**
   * Entrada provisória, até o login único da Central: cria os três usuários de
   * desenvolvimento e deixa escolher um deles, sem senha.
   */
  DEV_LOGIN_ENABLED: z.stringbool().default(false),
});

/**
 * Regras entre variáveis: prazos da sessão coerentes e, em produção, nada de
 * entrar sem senha.
 */
export const envSchema = baseEnvSchema.superRefine((env, ctx) => {
  const idle = durationToMs(env.SESSION_IDLE_TTL);
  if (idle <= SESSION_TOUCH_INTERVAL_MS) {
    ctx.addIssue({
      code: 'custom',
      path: ['SESSION_IDLE_TTL'],
      message: 'SESSION_IDLE_TTL precisa ser maior que 1 minuto (ex.: 30m)',
    });
  }
  if (idle > durationToMs(env.SESSION_ABSOLUTE_TTL)) {
    ctx.addIssue({
      code: 'custom',
      path: ['SESSION_IDLE_TTL'],
      message:
        'SESSION_IDLE_TTL não pode ser maior que SESSION_ABSOLUTE_TTL, a validade máxima da sessão',
    });
  }

  if (env.NODE_ENV === 'production' && env.DEV_LOGIN_ENABLED) {
    ctx.addIssue({
      code: 'custom',
      path: ['DEV_LOGIN_ENABLED'],
      message:
        'DEV_LOGIN_ENABLED deixa qualquer pessoa entrar sem senha e não é permitido com NODE_ENV=production',
    });
  }
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    throw new Error(
      `Configuração inválida no .env:\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}
