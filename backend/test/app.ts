import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { SESSION_COOKIE } from '../src/auth/session-auth.provider.js';
import type { UserResponse } from '../src/users/user.response.js';

/** Sobe a aplicação inteira, com o banco do .env. */
export async function createApp(): Promise<NestExpressApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  configureApp(app);
  await app.init();
  return app;
}

/** O `Set-Cookie` da sessão, inteiro (com os atributos). */
export function sessionSetCookie(
  response: request.Response,
): string | undefined {
  const header = response.headers['set-cookie'] as unknown;
  const cookies = Array.isArray(header) ? (header as string[]) : [];
  return cookies.find((cookie) => cookie.startsWith(`${SESSION_COOKIE}=`));
}

export interface Session {
  user: UserResponse;
  /** Header `Cookie`, montado à mão: o cookie é `Secure`, e o supertest fala http. */
  cookie: string;
}

/** Entra como um dos usuários de desenvolvimento. */
export async function signInAs(
  app: NestExpressApplication,
  username: string,
): Promise<Session> {
  const options = await request(app.getHttpServer())
    .get('/api/auth/options')
    .expect(200);
  const { devUsers } = options.body as { devUsers: UserResponse[] };
  const user = devUsers.find((item) => item.username === username);
  if (!user)
    throw new Error(`Sem o usuário "${username}" (DEV_LOGIN_ENABLED?)`);

  const response = await request(app.getHttpServer())
    .post('/api/auth/dev-login')
    .send({ userId: user.id })
    .expect(200);
  return { user, cookie: sessionSetCookie(response)!.split(';')[0] };
}
