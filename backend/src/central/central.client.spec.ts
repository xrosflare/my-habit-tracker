import { ServiceUnavailableException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { CentralClient } from './central.client.js';

const ISSUER = 'https://central.exemplo.com';
const settings: Partial<Env> = {
  CENTRAL_ISSUER: ISSUER,
  CENTRAL_CLIENT_ID: 'habitos',
  CENTRAL_CLIENT_SECRET: 'segredo/com+sinais',
};
const metadata = {
  issuer: ISSUER,
  token_endpoint: `${ISSUER}/oidc/token`,
  jwks_uri: `${ISSUER}/oidc/jwks`,
  end_session_endpoint: `${ISSUER}/oidc/logout`,
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status });

/** Uma Central que responde `answer` à renovação e publica `published`. */
function setup(answer: () => Response, published: unknown = metadata) {
  const fetchMock = vi.fn((url: string, _init?: RequestInit) =>
    Promise.resolve(
      url.endsWith('/openid-configuration') ? json(200, published) : answer(),
    ),
  );
  const client = new CentralClient(
    {
      get: (name: keyof Env) => settings[name],
    } as unknown as ConfigService<Env, true>,
    fetchMock as unknown as typeof fetch,
  );
  return { client, fetchMock };
}

describe('CentralClient', () => {
  describe('renew', () => {
    it('devolve os tokens novos e prova quem é com o segredo', async () => {
      const { client, fetchMock } = setup(() =>
        json(200, { access_token: 'a', id_token: 'novo' }),
      );

      await expect(client.renew('guardado')).resolves.toEqual({
        idToken: 'novo',
        refreshToken: undefined,
      });

      const [url, init] = fetchMock.mock.lastCall!;
      expect(url).toBe(metadata.token_endpoint);
      const headers = init!.headers as Record<string, string>;
      expect(
        Buffer.from(
          headers.authorization.replace('Basic ', ''),
          'base64',
        ).toString(),
      ).toBe('habitos:segredo%2Fcom%2Bsinais');
      expect(String(init!.body as URLSearchParams)).toBe(
        'grant_type=refresh_token&refresh_token=guardado',
      );
    });

    it.each([
      [400, 'invalid_grant'],
      [401, 'invalid_client'],
    ])(
      'recusa da Central (%i %s) é null: a sessão acaba',
      async (status, error) => {
        const { client } = setup(() => json(status, { error }));
        await expect(client.renew('x')).resolves.toBeNull();
      },
    );

    it.each([
      ['500', () => json(500, { error: 'server_error' })],
      ['502 do proxy', () => new Response('<html>', { status: 502 })],
      ['404 sem a resposta do protocolo', () => json(404, {})],
      ['200 sem JSON', () => new Response('oi')],
    ])('%s não é recusa: lança 503', async (_name, answer) => {
      const { client } = setup(answer);
      await expect(client.renew('x')).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
    });

    it('sem conexão, lança 503', async () => {
      const { client, fetchMock } = setup(() => json(200, {}));
      fetchMock.mockRejectedValue(new TypeError('fetch failed'));
      await expect(client.renew('x')).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
    });

    it('não confia em quem se apresenta com outro issuer', async () => {
      const { client, fetchMock } = setup(() => json(200, {}), {
        ...metadata,
        issuer: 'https://malicioso.exemplo.com',
      });

      await expect(client.renew('x')).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
      // O refresh token nem chega a ser mandado.
      expect(fetchMock).toHaveBeenCalledOnce();
    });
  });

  it('monta a saída com o ID token e a página de volta, buscando os endereços uma vez', async () => {
    const { client, fetchMock } = setup(() => json(200, {}));

    const url = await client.signOutUrl(
      'id.do.login',
      'https://app.exemplo.com/saiu',
    );
    await client.signOutUrl('outro', 'https://app.exemplo.com/saiu');

    expect(url).toBe(
      `${ISSUER}/oidc/logout?id_token_hint=id.do.login&post_logout_redirect_uri=https%3A%2F%2Fapp.exemplo.com%2Fsaiu`,
    );
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});
