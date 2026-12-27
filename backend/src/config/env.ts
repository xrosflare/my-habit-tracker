import { z } from 'zod';

const csv = z.string().transform((value) =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean),
);

/** Opcional de verdade: `VARIAVEL=` (vazia no .env) conta como ausente. */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (value) => (value === '' ? undefined : value),
    schema.optional(),
  );

export const LOOPBACK_HOSTS: ReadonlySet<string> = new Set([
  'localhost',
  '127.0.0.1',
  '[::1]',
]);

/**
 * Só o endereço de um site (`https://habitos.exemplo.com`). `http` apenas na
 * própria máquina: por ele passam o código do login e o cookie de sessão.
 */
const siteUrl = (name: string) =>
  z.string({ error: `${name} é obrigatória` }).refine((value) => {
    const url = URL.parse(value);
    return (
      url !== null &&
      url.origin === value &&
      (url.protocol === 'https:' ||
        (url.protocol === 'http:' && LOOPBACK_HOSTS.has(url.hostname)))
    );
  }, `${name} deve ser só o endereço, com https:// e sem barra no fim (http:// apenas em localhost)`);

/** Vem da Central, na tela do login único deste sistema. */
const centralCredential = (name: string) =>
  z
    .string({ error: `${name} é obrigatória` })
    .trim()
    .min(
      1,
      `${name} é obrigatória: na Central, abra Administração > Sistemas > Editar > Ligar login único`,
    );

/**
 * Em DEV ninguém fala com a Central: estes valores tomam o lugar dos que
 * estiverem no .env. O domínio `.invalid` não existe, por definição.
 */
const NO_CENTRAL = {
  CENTRAL_ISSUER: 'https://central.invalid',
  CENTRAL_CLIENT_ID: 'dev',
  CENTRAL_CLIENT_SECRET: 'dev',
};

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
const databaseEnvSchema = z.object({
  DB_HOST: z.string().min(1).default('localhost'),
  DB_PORT: z.coerce.number().int().positive().default(5442),
  DB_USER: z.string().min(1),
  DB_PASSWORD: z.string().min(1),
  DB_NAME: z.string().min(1),
  DB_SSL: z.stringbool().default(false),
});

const baseEnvSchema = databaseEnvSchema.extend({
  /**
   * Quem valida os usuários. PROD: a Central. DEV: ninguém; a pessoa escolhe um
   * usuário fictício. Sem ela vale PROD, para um esquecimento nunca abrir o app.
   */
  APP_ENV: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z
      .enum(['DEV', 'PROD'], { error: 'APP_ENV deve ser DEV ou PROD' })
      .default('PROD'),
  ),
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(3010),
  CORS_ORIGINS: csv.default(['http://localhost:5183']),
  TRUST_PROXY: z.stringbool().default(false),

  /** Endereço deste site no navegador: a Central devolve a pessoa a ele. */
  APP_URL: siteUrl('APP_URL'),
  /** Endereço da Central no navegador: o `iss` dos tokens. */
  CENTRAL_ISSUER: siteUrl('CENTRAL_ISSUER'),
  CENTRAL_CLIENT_ID: centralCredential('CENTRAL_CLIENT_ID'),
  CENTRAL_CLIENT_SECRET: centralCredential('CENTRAL_CLIENT_SECRET'),
  /**
   * Num container, o nome que leva ao `localhost` do computador, onde está a
   * Central. Vazia fora do Docker.
   */
  LOCALHOST_GATEWAY: optional(z.string().min(1)),

  /** Tempo sem uso que encerra a sessão: cada requisição renova o prazo. */
  SESSION_IDLE_TTL: duration('SESSION_IDLE_TTL').default('2h'),
  /** Validade máxima da sessão, mesmo em uso. */
  SESSION_ABSOLUTE_TTL: duration('SESSION_ABSOLUTE_TTL').default('12h'),

  THROTTLE_LIMIT: z.coerce.number().int().positive().default(100),
});

/** Regras entre variáveis: onde o DEV pode ligar e os prazos da sessão. */
export const envSchema = baseEnvSchema.superRefine((env, ctx) => {
  if (env.APP_ENV === 'DEV') {
    if (env.NODE_ENV === 'production') {
      ctx.addIssue({
        code: 'custom',
        path: ['APP_ENV'],
        message:
          'APP_ENV=DEV deixa entrar sem senha e não vale com NODE_ENV=production: use APP_ENV=PROD',
      });
    }
    if (!LOOPBACK_HOSTS.has(new URL(env.APP_URL).hostname)) {
      ctx.addIssue({
        code: 'custom',
        path: ['APP_ENV'],
        message:
          'APP_ENV=DEV deixa entrar sem senha e só vale com APP_URL em localhost: use APP_ENV=PROD',
      });
    }
  }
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
});

export type Env = z.infer<typeof envSchema>;
export type DatabaseEnv = z.infer<typeof databaseEnvSchema>;

export const validateEnv = (raw: Record<string, unknown>): Env =>
  parse(envSchema, raw.APP_ENV === 'DEV' ? { ...raw, ...NO_CENTRAL } : raw);

/** Só o banco: as migrations pela linha de comando não falam com a Central. */
export const validateDatabaseEnv = (
  raw: Record<string, unknown>,
): DatabaseEnv => parse(databaseEnvSchema, raw);

function parse<T extends z.ZodType>(
  schema: T,
  raw: Record<string, unknown>,
): z.infer<T> {
  const result = schema.safeParse(raw);
  if (!result.success) {
    throw new Error(
      `Configuração inválida no .env:\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}
