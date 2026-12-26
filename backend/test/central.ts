import {
  createHash,
  generateKeyPairSync,
  randomBytes,
  randomUUID,
  sign,
  type KeyObject,
} from 'node:crypto';

/** O que o vitest.config.e2e.ts põe no ambiente: o e2e nunca fala com a Central real. */
export const CENTRAL_ENV = {
  APP_URL: 'http://localhost:8090',
  CENTRAL_ISSUER: 'http://localhost:8080',
  CENTRAL_CLIENT_ID: 'habitos-e2e',
  CENTRAL_CLIENT_SECRET: 'segredo-do-e2e',
} as const;

const ISSUER = CENTRAL_ENV.CENTRAL_ISSUER;
const CLIENT_ID = CENTRAL_ENV.CENTRAL_CLIENT_ID;
const LOGOUT_EVENT = 'http://schemas.openid.net/event/backchannel-logout';

/** Alguém com conta na Central. */
export interface Person {
  id: string;
  name: string;
  username?: string;
}

interface Login {
  person: Person;
  sid: string;
}

interface PendingCode extends Login {
  nonce: string;
  challenge: string;
  redirectUri: string;
}

const token = () => randomBytes(24).toString('base64url');
const seconds = () => Math.floor(Date.now() / 1000);
const encode = (value: unknown) =>
  Buffer.from(JSON.stringify(value)).toString('base64url');
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

/**
 * Central de mentira, em memória: responde como a de verdade o pedaço do
 * contrato (INTEGRACAO.md) que esta aplicação usa. Entra no lugar do `fetch` do
 * backend; o "navegador" passa por ela em `authorize`.
 */
export class FakeCentral {
  private readonly keys = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  private readonly codes = new Map<string, PendingCode>();
  private readonly logins = new Map<string, Login>();

  /** Fora do ar: nenhuma chamada tem resposta. */
  down = false;
  /** Quantas vezes perguntaram se um login ainda vale. */
  renewals = 0;
  /** Troca dados do próximo ID token, para simular um token errado. */
  idTokenChanges: Record<string, unknown> = {};
  /** Assina o próximo ID token com uma chave que a Central não publica. */
  forgedKey: KeyObject | null = null;

  /**
   * A pessoa entra (ou já estava dentro) e volta para a aplicação: devolve o
   * caminho do retorno, com o código.
   */
  authorize(loginUrl: string, person: Person, sid: string = randomUUID()) {
    const { searchParams: params } = new URL(loginUrl);
    const code = token();
    this.codes.set(code, {
      person,
      sid,
      nonce: params.get('nonce')!,
      challenge: params.get('code_challenge')!,
      redirectUri: params.get('redirect_uri')!,
    });
    const back = new URL(params.get('redirect_uri')!);
    back.searchParams.set('code', code);
    back.searchParams.set('state', params.get('state')!);
    back.searchParams.set('iss', ISSUER);
    return back.pathname + back.search;
  }

  /** O login acabou lá (saiu, desativado, sem acesso): a renovação é recusada. */
  end(sid: string): void {
    for (const [refreshToken, login] of this.logins) {
      if (login.sid === sid) this.logins.delete(refreshToken);
    }
  }

  /** Um aviso de saída como a Central manda; `changes` com `undefined` tira o dado. */
  logoutToken(
    changes: Record<string, unknown>,
    { typ = 'logout+jwt', key }: { typ?: string; key?: KeyObject } = {},
  ): string {
    return this.jwt(
      {
        iss: ISSUER,
        aud: CLIENT_ID,
        iat: seconds(),
        exp: seconds() + 120,
        jti: token(),
        events: { [LOGOUT_EVENT]: {} },
        ...changes,
      },
      { typ, key },
    );
  }

  /** No lugar do `fetch` do backend. */
  readonly fetch: typeof fetch = async (input, init) => {
    if (this.down) throw new TypeError('fetch failed');
    const { pathname, origin } = new URL(input as string);
    if (origin !== ISSUER) throw new Error(`Chamada inesperada: ${pathname}`);

    switch (pathname) {
      case '/.well-known/openid-configuration':
        return json(200, {
          issuer: ISSUER,
          authorization_endpoint: `${ISSUER}/oidc/authorize`,
          token_endpoint: `${ISSUER}/oidc/token`,
          userinfo_endpoint: `${ISSUER}/oidc/userinfo`,
          jwks_uri: `${ISSUER}/oidc/jwks`,
          end_session_endpoint: `${ISSUER}/oidc/logout`,
          authorization_response_iss_parameter_supported: true,
        });
      case '/oidc/jwks':
        return json(200, {
          keys: [
            {
              ...this.keys.publicKey.export({ format: 'jwk' }),
              kid: 'chave-e2e',
              alg: 'ES256',
              use: 'sig',
            },
          ],
        });
      case '/oidc/token':
        return this.token(
          new Headers(init?.headers).get('authorization'),
          new URLSearchParams(init?.body as URLSearchParams),
        );
      case '/oidc/userinfo':
        return this.userinfo(new Headers(init?.headers).get('authorization'));
      default:
        throw new Error(`Chamada inesperada: ${pathname}`);
    }
  };

  private token(authorization: string | null, body: URLSearchParams): Response {
    const expected = Buffer.from(
      `${CLIENT_ID}:${CENTRAL_ENV.CENTRAL_CLIENT_SECRET}`,
    ).toString('base64');
    if (authorization !== `Basic ${expected}`) {
      return json(401, { error: 'invalid_client' });
    }

    if (body.get('grant_type') === 'refresh_token') {
      this.renewals += 1;
      const refreshToken = body.get('refresh_token')!;
      const login = this.logins.get(refreshToken);
      if (!login) return json(400, { error: 'invalid_grant' });
      return this.tokens(login, refreshToken);
    }

    const code = body.get('code')!;
    const pending = this.codes.get(code);
    this.codes.delete(code);
    const challenge = createHash('sha256')
      .update(body.get('code_verifier') ?? '')
      .digest('base64url');
    if (
      pending?.challenge !== challenge ||
      pending.redirectUri !== body.get('redirect_uri')
    ) {
      return json(400, { error: 'invalid_grant' });
    }
    const refreshToken = token();
    const { person, sid, nonce } = pending;
    this.logins.set(refreshToken, { person, sid });
    return this.tokens({ person, sid }, refreshToken, nonce);
  }

  private tokens(login: Login, refreshToken: string, nonce?: string) {
    const idToken = this.jwt(
      {
        iss: ISSUER,
        aud: CLIENT_ID,
        sub: login.person.id,
        sid: login.sid,
        iat: seconds(),
        exp: seconds() + 300,
        ...(nonce && { nonce }),
        ...this.idTokenChanges,
      },
      { typ: 'JWT', key: this.forgedKey ?? undefined },
    );
    this.idTokenChanges = {};
    this.forgedKey = null;
    return json(200, {
      access_token: refreshToken,
      token_type: 'Bearer',
      expires_in: 300,
      refresh_token: refreshToken,
      id_token: idToken,
    });
  }

  private userinfo(authorization: string | null): Response {
    const login = this.logins.get(authorization?.replace('Bearer ', '') ?? '');
    if (!login) return json(401, { error: 'invalid_token' });
    const { id, name, username } = login.person;
    return json(200, { sub: id, name, preferred_username: username });
  }

  private jwt(
    claims: Record<string, unknown>,
    { typ, key = this.keys.privateKey }: { typ: string; key?: KeyObject },
  ): string {
    const content = `${encode({ alg: 'ES256', typ, kid: 'chave-e2e' })}.${encode(claims)}`;
    const signature = sign('sha256', Buffer.from(content), {
      key,
      dsaEncoding: 'ieee-p1363',
    });
    return `${content}.${signature.toString('base64url')}`;
  }
}
