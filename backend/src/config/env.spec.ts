import { durationToMs, validateDatabaseEnv, validateEnv } from './env.js';

const database = { DB_USER: 'habits', DB_PASSWORD: 'x', DB_NAME: 'habits' };
const required = {
  ...database,
  APP_URL: 'http://localhost:8090',
  CENTRAL_ISSUER: 'http://localhost:8080',
  CENTRAL_CLIENT_ID: 'habitos-1a2b',
  CENTRAL_CLIENT_SECRET: 'segredo',
};

describe('validateEnv', () => {
  it('usa as portas da faixa deste app e os prazos padrão', () => {
    const env = validateEnv(required);

    expect(env).toMatchObject({
      NODE_ENV: 'development',
      PORT: 3010,
      DB_PORT: 5442,
      CORS_ORIGINS: ['http://localhost:5183'],
      SESSION_IDLE_TTL: '2h',
      SESSION_ABSOLUTE_TTL: '12h',
    });
  });

  it('recusa configuração sem os dados do banco', () => {
    expect(() => validateEnv({})).toThrow(/DB_USER/);
    expect(() => validateDatabaseEnv({})).toThrow(/DB_USER/);
  });

  it('separa as origens do CORS por vírgula', () => {
    const env = validateEnv({
      ...required,
      CORS_ORIGINS: 'http://a.exemplo.com, http://b.exemplo.com,',
    });

    expect(env.CORS_ORIGINS).toEqual([
      'http://a.exemplo.com',
      'http://b.exemplo.com',
    ]);
  });

  it.each([
    'APP_URL',
    'CENTRAL_ISSUER',
    'CENTRAL_CLIENT_ID',
    'CENTRAL_CLIENT_SECRET',
  ])('sem %s ninguém entraria, então a API não sobe', (name) => {
    const message = new RegExp(
      `${name} (é obrigatória|deve ser só o endereço)`,
    );
    expect(() => validateEnv({ ...required, [name]: undefined })).toThrow(
      message,
    );
    expect(() => validateEnv({ ...required, [name]: '' })).toThrow(message);
  });

  it('as migrations não precisam dos dados da Central', () => {
    expect(validateDatabaseEnv(database)).toMatchObject({ DB_PORT: 5442 });
  });

  it.each([
    ['com barra no fim', 'https://central.exemplo.com/'],
    ['com caminho', 'https://central.exemplo.com/login'],
    ['http fora do localhost', 'http://central.exemplo.com'],
    ['sem ser um endereço', 'central'],
  ])('recusa um CENTRAL_ISSUER %s', (_name, value) => {
    expect(() => validateEnv({ ...required, CENTRAL_ISSUER: value })).toThrow(
      /CENTRAL_ISSUER deve ser só o endereço/,
    );
  });

  it('aceita https em qualquer endereço', () => {
    const env = validateEnv({
      ...required,
      APP_URL: 'https://habitos.exemplo.com',
      CENTRAL_ISSUER: 'https://central.exemplo.com',
    });
    expect(env.APP_URL).toBe('https://habitos.exemplo.com');
  });

  it('LOCALHOST_GATEWAY vazia conta como ausente', () => {
    expect(
      validateEnv({ ...required, LOCALHOST_GATEWAY: '' }).LOCALHOST_GATEWAY,
    ).toBeUndefined();
  });

  it('recusa a entrada sem senha em produção', () => {
    expect(() =>
      validateEnv({
        ...required,
        NODE_ENV: 'production',
        DEV_LOGIN_ENABLED: 'true',
      }),
    ).toThrow(/DEV_LOGIN_ENABLED deixa qualquer pessoa entrar sem senha/);
  });

  it('aceita a entrada sem senha fora de produção', () => {
    const env = validateEnv({ ...required, DEV_LOGIN_ENABLED: 'true' });

    expect(env.DEV_LOGIN_ENABLED).toBe(true);
  });

  it.each(['2', 'duas horas', '0h', '-1h'])(
    'recusa o prazo de sessão "%s"',
    (value) => {
      expect(() =>
        validateEnv({ ...required, SESSION_IDLE_TTL: value }),
      ).toThrow(/SESSION_IDLE_TTL deve ser como 30m, 2h ou 7d/);
    },
  );

  it('recusa prazo sem uso curto demais ou maior que a validade máxima', () => {
    expect(() => validateEnv({ ...required, SESSION_IDLE_TTL: '1m' })).toThrow(
      /maior que 1 minuto/,
    );
    expect(() =>
      validateEnv({
        ...required,
        SESSION_IDLE_TTL: '13h',
        SESSION_ABSOLUTE_TTL: '12h',
      }),
    ).toThrow(/não pode ser maior que SESSION_ABSOLUTE_TTL/);
  });
});

describe('durationToMs', () => {
  it('converte cada unidade', () => {
    expect(durationToMs('30s')).toBe(30_000);
    expect(durationToMs('2h')).toBe(7_200_000);
    expect(durationToMs('1w')).toBe(604_800_000);
  });
});
