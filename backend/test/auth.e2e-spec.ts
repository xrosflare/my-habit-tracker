/**
 * Login único, sessão e saída contra o PostgreSQL do .env, com uma Central de
 * mentira. Requer o banco rodando (`npm run db:up` na raiz). Cria pessoas
 * próprias e as apaga no fim.
 */
import { generateKeyPairSync, randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { DEV_USERS } from '../src/auth/dev/dev-users.js';
import { SESSION_COOKIE } from '../src/auth/session-auth.provider.js';
import {
  createApp,
  LOGIN,
  newPerson,
  removePeople,
  sessionSetCookie,
  setCookies,
  signInAs,
  startLogin,
  type Session,
} from './app.js';
import { CENTRAL_ENV, type FakeCentral } from './central.js';

describe('Login pela Central (e2e)', () => {
  let app: NestExpressApplication;
  let central: FakeCentral;
  const ana = newPerson('Ana');
  const bruno = newPerson('Bruno');

  const http = () => request(app.getHttpServer());
  const me = (cookie: string) =>
    http().get('/api/auth/me').set('Cookie', cookie);

  /** Faz de conta que a última conversa com a Central foi há `minutes` minutos. */
  const age = (session: Session, minutes: number) =>
    app
      .get(DataSource)
      .query(
        `UPDATE sessions SET checked_at = now() - $1 * interval '1 minute' WHERE central_sid = $2`,
        [minutes, session.sid],
      );

  /** Volta da Central com um login começado agora. */
  async function comeBack(change: (path: string) => string = (path) => path) {
    const { url, cookie } = await startLogin(app);
    return http()
      .get(change(central.authorize(url, ana)))
      .set('Cookie', cookie)
      .expect(302);
  }

  beforeAll(async () => {
    ({ app, central } = await createApp());
  });

  afterEach(() => {
    central.down = false;
  });

  afterAll(async () => {
    await removePeople(app, ana, bruno);
    await app.close();
  });

  it('GET /api/health responde sem sessão', async () => {
    await http().get('/api/health').expect(200, { status: 'ok' });
  });

  describe('entrar', () => {
    it('sem sessão, as rotas respondem 401', async () => {
      await http().get('/api/auth/me').expect(401);
      await http().get('/api/habits').expect(401);
      await http()
        .get('/api/habits')
        .set('Cookie', `${SESSION_COOKIE}=sessao-inventada`)
        .expect(401);
    });

    it('a entrada sem senha do modo DEV não existe', async () => {
      await http().get('/api/auth/dev/users').expect(404);
      await http()
        .post('/api/auth/dev/login')
        .send({ userId: DEV_USERS[0].id })
        .expect(404);
    });

    it('leva à Central com PKCE, state e nonce, e prende a volta a este navegador', async () => {
      const response = await http().get(LOGIN).expect(302);

      const url = new URL(response.headers.location);
      expect(url.origin + url.pathname).toBe(
        `${CENTRAL_ENV.CENTRAL_ISSUER}/oidc/authorize`,
      );
      expect(Object.fromEntries(url.searchParams)).toMatchObject({
        client_id: CENTRAL_ENV.CENTRAL_CLIENT_ID,
        redirect_uri: `${CENTRAL_ENV.APP_URL}/api/auth/oidc/central/callback`,
        response_type: 'code',
        scope: 'openid profile',
        code_challenge_method: 'S256',
        code_challenge: expect.any(String) as string,
        state: expect.any(String) as string,
        nonce: expect.any(String) as string,
      });
      const [cookie] = setCookies(response);
      expect(cookie).toMatch(/HttpOnly/i);
      expect(cookie).toMatch(/Secure/i);
      expect(cookie).not.toContain(url.searchParams.get('state')!);
    });

    it('abre a sessão num cookie HttpOnly, Secure e SameSite=Lax, com o nome da pessoa', async () => {
      const response = await comeBack();

      expect(response.headers.location).toBe('/');
      const cookie = sessionSetCookie(response)!;
      expect(cookie).toMatch(/; HttpOnly/i);
      expect(cookie).toMatch(/; Secure/i);
      expect(cookie).toMatch(/; SameSite=Lax/i);
      expect(cookie).toMatch(/; Path=\//i);
      expect(cookie).not.toMatch(/; Domain=/i);

      await me(cookie.split(';')[0]).expect(200, {
        id: ana.id,
        name: 'Ana',
        username: 'ana',
        dev: false,
      });
    });

    it.each([
      ['/ano', '/ano'],
      // A marca com que o site reconhece quem acabou de voltar da Central.
      ['/ano?ano=2025#entrou', '/ano?ano=2025#entrou'],
      ['https://malicioso.exemplo.com/', '/'],
      ['//malicioso.exemplo.com', '/'],
    ])('quem pediu %s volta a %s', async (asked, expected) => {
      const { url, cookie } = await startLogin(app, asked);

      const response = await http()
        .get(central.authorize(url, ana))
        .set('Cookie', cookie)
        .expect(302);

      expect(response.headers.location).toBe(expected);
    });

    it('quem volta com outro nome continua sendo a mesma pessoa', async () => {
      const before = await signInAs(app, central, bruno);
      await http()
        .post('/api/habits')
        .set('Cookie', before.cookie)
        .send({ name: 'Ler', weeklyGoal: 3, color: 'blue' })
        .expect(201);

      const renamed = { id: bruno.id, name: 'Bruno Lima' };
      const after = await signInAs(app, central, renamed);

      await me(after.cookie).expect(200, {
        ...renamed,
        username: null,
        dev: false,
      });
      const habits = await http()
        .get('/api/habits')
        .set('Cookie', after.cookie)
        .expect(200);
      expect(habits.body).toMatchObject([{ name: 'Ler' }]);
    });
  });

  describe('o que é recusado na volta', () => {
    /** Não abriu sessão e foi para a tela que explica. */
    function expectProblem(response: request.Response, reason: string) {
      expect(response.headers.location).toBe(`/nao-entrou?motivo=${reason}`);
      expect(sessionSetCookie(response)).toBeUndefined();
    }

    it('state de outro login', async () => {
      const response = await comeBack((path) =>
        path.replace(/state=[^&]+/, 'state=inventado'),
      );
      expectProblem(response, 'expirou');
    });

    it('outro navegador, sem o cookie de quem começou', async () => {
      const { url } = await startLogin(app);
      const response = await http()
        .get(central.authorize(url, ana))
        .expect(302);
      expectProblem(response, 'expirou');
    });

    it('o mesmo retorno pela segunda vez', async () => {
      const { url, cookie } = await startLogin(app);
      const path = central.authorize(url, ana);
      await http().get(path).set('Cookie', cookie).expect(302);

      const again = await http().get(path).set('Cookie', cookie).expect(302);
      expectProblem(again, 'expirou');
    });

    it('a Central disse que não', async () => {
      const response = await comeBack((path) =>
        path.replace(/code=[^&]+/, 'error=access_denied'),
      );
      expectProblem(response, 'expirou');
    });

    it.each([
      ['de outro emissor', { iss: 'https://malicioso.exemplo.com' }],
      ['para outra aplicação', { aud: 'outra-aplicacao' }],
      ['de outro login (nonce)', { nonce: 'outro' }],
      ['vencido', { exp: 1 }],
      ['sem a sessão da Central (sid)', { sid: undefined }],
    ])('ID token %s', async (_name, changes) => {
      central.idTokenChanges = changes;
      expectProblem(await comeBack(), 'recusado');
    });

    it('ID token assinado por outra chave', async () => {
      const { privateKey } = generateKeyPairSync('ec', {
        namedCurve: 'P-256',
      });
      central.forgedKey = privateKey;
      expectProblem(await comeBack(), 'recusado');
    });

    it('Central fora do ar', async () => {
      const { url, cookie } = await startLogin(app);
      const path = central.authorize(url, ana);
      central.down = true;

      const response = await http().get(path).set('Cookie', cookie).expect(302);
      expectProblem(response, 'central');
    });
  });

  describe('sair', () => {
    it('encerra a sessão daqui e manda encerrar a da Central', async () => {
      const { cookie } = await signInAs(app, central, ana);

      const response = await http()
        .post('/api/auth/logout')
        .set('Cookie', cookie)
        .expect(200);

      const url = new URL((response.body as { redirectTo: string }).redirectTo);
      expect(url.origin + url.pathname).toBe(
        `${CENTRAL_ENV.CENTRAL_ISSUER}/oidc/logout`,
      );
      expect(url.searchParams.get('post_logout_redirect_uri')).toBe(
        `${CENTRAL_ENV.APP_URL}/saiu`,
      );
      expect(url.searchParams.get('id_token_hint')).toMatch(/^ey/);
      await me(cookie).expect(401);
    });

    it('sem sessão, só mostra que saiu', async () => {
      await http()
        .post('/api/auth/logout')
        .expect(200, { redirectTo: '/saiu' });
    });

    it('pedido por outro site é recusado, e a sessão continua', async () => {
      const { cookie } = await signInAs(app, central, ana);

      await http()
        .post('/api/auth/logout')
        .set('Cookie', cookie)
        .set('Origin', 'https://malicioso.exemplo.com')
        .expect(403);

      await me(cookie).expect(200);
    });
  });

  describe('aviso de saída da Central', () => {
    const notify = (logoutToken: string) =>
      http()
        .post('/api/auth/backchannel-logout')
        .type('form')
        .send({ logout_token: logoutToken });

    it('derruba na hora a sessão daquele login, e só ela', async () => {
      const computer = await signInAs(app, central, ana);
      const phone = await signInAs(app, central, ana);

      await notify(
        central.logoutToken({ sub: ana.id, sid: computer.sid }),
      ).expect(204);

      await me(computer.cookie).expect(401);
      await me(phone.cookie).expect(200);
    });

    it('sem o sid, derruba todas as sessões da pessoa', async () => {
      const computer = await signInAs(app, central, ana);
      const phone = await signInAs(app, central, ana);
      const other = await signInAs(app, central, bruno);

      await notify(central.logoutToken({ sub: ana.id })).expect(204);

      await me(computer.cookie).expect(401);
      await me(phone.cookie).expect(401);
      await me(other.cookie).expect(200);
    });

    const { privateKey: strangerKey } = generateKeyPairSync('ec', {
      namedCurve: 'P-256',
    });
    it.each([
      ['assinado por outra chave', {}, { key: strangerKey }],
      ['para outra aplicação', { aud: 'outra-aplicacao' }, {}],
      ['de outro emissor', { iss: 'https://malicioso.exemplo.com' }, {}],
      ['com nonce (um ID token)', { nonce: 'n' }, {}],
      ['sem o evento de saída', { events: {} }, {}],
      ['antigo', { iat: Math.floor(Date.now() / 1000) - 3600 }, {}],
      ['de outro tipo', {}, { typ: 'JWT' }],
      ['sem dizer de quem', { sid: undefined, sub: undefined }, {}],
    ])(
      'recusa um aviso %s, e a sessão continua',
      async (_n, changes, options) => {
        const { cookie, sid } = await signInAs(app, central, ana);

        await notify(
          central.logoutToken({ sub: ana.id, sid, ...changes }, options),
        ).expect(400);

        await me(cookie).expect(200);
      },
    );

    it('recusa o que não é um token', async () => {
      await notify('qualquer.coisa.aqui').expect(400);
      await http().post('/api/auth/backchannel-logout').expect(400);
    });
  });

  describe('revalidação com a Central', () => {
    it('dentro dos 5 minutos, não pergunta', async () => {
      const session = await signInAs(app, central, ana);
      await age(session, 4);
      const before = central.renewals;

      await me(session.cookie).expect(200);

      expect(central.renewals).toBe(before);
    });

    it('passados 5 minutos, pergunta uma vez e vale por mais 5', async () => {
      const session = await signInAs(app, central, ana);
      await age(session, 6);
      const before = central.renewals;

      const answers = await Promise.all(
        Array.from({ length: 5 }, () => me(session.cookie)),
      );
      await me(session.cookie).expect(200);

      expect(answers.map(({ status }) => status)).toEqual([
        200, 200, 200, 200, 200,
      ]);
      expect(central.renewals).toBe(before + 1);
    });

    it('se a Central recusar, a sessão acaba mesmo sem o aviso ter chegado', async () => {
      const session = await signInAs(app, central, ana);
      central.end(session.sid);
      await age(session, 6);

      await me(session.cookie).expect(401);

      const rows: unknown[] = await app
        .get(DataSource)
        .query('SELECT 1 FROM sessions WHERE central_sid = $1', [session.sid]);
      expect(rows).toEqual([]);
    });

    it('com a Central fora do ar, responde 503 sem derrubar a sessão', async () => {
      const session = await signInAs(app, central, ana);
      await age(session, 6);

      central.down = true;
      const down = await me(session.cookie).expect(503);
      expect((down.body as { message: string }).message).toBe(
        'A Central não respondeu. Tente de novo em instantes.',
      );

      central.down = false;
      await me(session.cookie).expect(200);
    });
  });

  it('sessão sem um login da Central, como a do modo DEV, não vale', async () => {
    const session = await signInAs(app, central, ana);
    await app.get(DataSource).query(
      `UPDATE sessions
            SET refresh_token = NULL, id_token = NULL, checked_at = NULL
          WHERE central_sid = $1`,
      [session.sid],
    );

    await me(session.cookie).expect(401);
  });

  it('o atalho do cabeçalho leva ao portal da Central', async () => {
    const response = await http().get('/api/auth/central').expect(302);
    expect(response.headers.location).toBe(CENTRAL_ENV.CENTRAL_ISSUER);
  });

  it('o mesmo sid não abre a sessão de outra pessoa', async () => {
    const sid = randomUUID();
    await signInAs(app, central, ana, sid);
    const other = await signInAs(app, central, bruno, sid);
    const response = await me(other.cookie).expect(200);
    expect(response.body).toMatchObject({ id: bruno.id });
  });
});
