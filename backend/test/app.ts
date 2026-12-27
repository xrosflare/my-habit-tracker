import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { In, DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { SESSION_COOKIE } from '../src/auth/session-auth.provider.js';
import { SessionEntity } from '../src/auth/session.entity.js';
import { CENTRAL_FETCH } from '../src/central/central.fetch.js';
import { User } from '../src/users/user.entity.js';
import { FakeCentral, type Person } from './central.js';

export const LOGIN = '/api/auth/oidc/central/login';

/** Sobe a aplicação inteira, com o banco do .env e uma Central de mentira. */
export async function createApp(): Promise<{
  app: NestExpressApplication;
  central: FakeCentral;
}> {
  const central = new FakeCentral();
  return { app: await startApp(central.fetch), central };
}

/** Sobe a aplicação inteira, mandando a `centralFetch` o que iria para a Central. */
export async function startApp(
  centralFetch: typeof fetch,
): Promise<NestExpressApplication> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(CENTRAL_FETCH)
    .useValue(centralFetch)
    .compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  configureApp(app);
  await app.init();
  return app;
}

/** Os cookies que a resposta mandou guardar, inteiros (com os atributos). */
export function setCookies(response: request.Response): string[] {
  const header = response.headers['set-cookie'] as unknown;
  return Array.isArray(header) ? (header as string[]) : [];
}

/** O `Set-Cookie` da sessão, se veio um com valor. */
export const sessionSetCookie = (
  response: request.Response,
): string | undefined =>
  setCookies(response).find((cookie) =>
    new RegExp(`^${SESSION_COOKIE}=[^;]`).test(cookie),
  );

/** Header `Cookie`, montado à mão: os cookies são `Secure`, e o supertest fala http. */
const toHeader = (cookies: string[]) =>
  cookies.map((cookie) => cookie.split(';')[0]).join('; ');

/** Uma pessoa nova na Central: cada arquivo usa as suas e apaga no fim. */
export const newPerson = (name: string): Person => ({
  id: randomUUID(),
  name,
  username: name.toLowerCase(),
});

/** Apaga as pessoas do teste, com os hábitos e as sessões delas. */
export async function removePeople(
  app: NestExpressApplication,
  ...people: Person[]
): Promise<void> {
  const ids = In(people.map(({ id }) => id));
  const dataSource = app.get(DataSource);
  await dataSource.getRepository(SessionEntity).delete({ userId: ids });
  await dataSource.getRepository(User).delete({ id: ids });
}

/** Começa um login: a URL da Central e o cookie que prende a volta a este navegador. */
export async function startLogin(
  app: NestExpressApplication,
  redirectTo?: string,
): Promise<{ url: string; cookie: string }> {
  const response = await request(app.getHttpServer())
    .get(LOGIN)
    .query(redirectTo === undefined ? {} : { redirectTo })
    .expect(302);
  return {
    url: response.headers.location,
    cookie: toHeader(setCookies(response)),
  };
}

export interface Session {
  person: Person;
  /** Sessão da Central em que este login foi feito. */
  sid: string;
  cookie: string;
}

/** Entra pela Central, do começo ao fim. */
export async function signInAs(
  app: NestExpressApplication,
  central: FakeCentral,
  person: Person,
  sid: string = randomUUID(),
): Promise<Session> {
  const { url, cookie } = await startLogin(app);
  const response = await request(app.getHttpServer())
    .get(central.authorize(url, person, sid))
    .set('Cookie', cookie)
    .expect(302);
  const session = sessionSetCookie(response);
  if (!session) throw new Error(`Não entrou: ${response.headers.location}`);
  return { person, sid, cookie: session.split(';')[0] };
}
