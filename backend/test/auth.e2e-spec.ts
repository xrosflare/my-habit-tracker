/**
 * Entrada, sessão e saída contra o PostgreSQL do .env. Requer o banco rodando
 * (`npm run db:up` na raiz) e DEV_LOGIN_ENABLED=true.
 */
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { SESSION_COOKIE } from '../src/auth/session-auth.provider.js';
import { createApp, sessionSetCookie, signInAs } from './app.js';

describe('Entrada e sessão (e2e)', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/health responde sem sessão', async () => {
    await request(app.getHttpServer())
      .get('/api/health')
      .expect(200, { status: 'ok' });
  });

  it('oferece três usuários, sempre na mesma ordem', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/auth/options')
      .expect(200);

    const { devUsers } = response.body as { devUsers: { username: string }[] };
    expect(devUsers.map((user) => user.username)).toEqual([
      'ana',
      'bruno',
      'carla',
    ]);
  });

  it('rotas protegidas exigem sessão', async () => {
    await request(app.getHttpServer()).get('/api/auth/me').expect(401);
    await request(app.getHttpServer()).get('/api/habits').expect(401);
    await request(app.getHttpServer())
      .get('/api/habits')
      .set('Cookie', `${SESSION_COOKIE}=sessao-inventada`)
      .expect(401);
  });

  it('escolher um usuário abre a sessão num cookie HttpOnly, Secure e SameSite=Lax', async () => {
    const { user } = await signInAs(app, 'ana');

    const response = await request(app.getHttpServer())
      .post('/api/auth/dev-login')
      .send({ userId: user.id })
      .expect(200);
    const cookie = sessionSetCookie(response)!;

    expect(response.body).toEqual(user);
    expect(cookie).toMatch(/; HttpOnly/i);
    expect(cookie).toMatch(/; Secure/i);
    expect(cookie).toMatch(/; SameSite=Lax/i);
    expect(cookie).toMatch(/; Path=\//i);
    expect(cookie).not.toMatch(/; Domain=/i);
  });

  it('recusa id inválido (400), usuário que não existe (404) e outra origem (403)', async () => {
    const server = app.getHttpServer();
    const invalid = await request(server)
      .post('/api/auth/dev-login')
      .send({ userId: 'ana' })
      .expect(400);
    expect(JSON.stringify(invalid.body)).toContain(
      'Escolha um dos usuários da lista',
    );

    await request(server)
      .post('/api/auth/dev-login')
      .send({ userId: '00000000-0000-4000-8000-000000000000' })
      .expect(404);

    const { user } = await signInAs(app, 'ana');
    const crossSite = await request(server)
      .post('/api/auth/dev-login')
      .set('Origin', 'https://malicioso.exemplo.com')
      .send({ userId: user.id })
      .expect(403);
    expect(sessionSetCookie(crossSite)).toBeUndefined();
  });

  it('trocar de usuário encerra a sessão: o mesmo cookie passa a dar 401', async () => {
    const { user, cookie } = await signInAs(app, 'bruno');
    const me = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Cookie', cookie)
      .expect(200);
    expect(me.body).toEqual(user);

    await request(app.getHttpServer())
      .post('/api/auth/logout')
      .set('Cookie', cookie)
      .expect(204);

    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Cookie', cookie)
      .expect(401);
  });

  it('sair sem sessão responde 204', async () => {
    await request(app.getHttpServer()).post('/api/auth/logout').expect(204);
  });
});
