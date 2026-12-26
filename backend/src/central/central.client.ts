import {
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  JwksClient,
  JwtError,
  JwtVerifier,
  type JwtClaims,
} from '@nestjs/authentication';
import { z } from 'zod';
import type { Env } from '../config/env.js';
import { CENTRAL_FETCH } from './central.fetch.js';

const metadataSchema = z.object({
  issuer: z.string(),
  token_endpoint: z.url(),
  jwks_uri: z.url(),
  end_session_endpoint: z.url(),
});
type Metadata = z.infer<typeof metadataSchema>;

const refreshedSchema = z.object({
  id_token: z.string().optional(),
  refresh_token: z.string().optional(),
});

const refusalSchema = z.object({ error: z.string() });

/** Tokens novos de uma renovação que a Central aceitou. */
export interface RenewedTokens {
  idToken?: string;
  refreshToken?: string;
}

const LOGOUT_EVENT = 'http://schemas.openid.net/event/backchannel-logout';
const METADATA_TTL_MS = 60 * 60_000;
const TIMEOUT_MS = 5_000;

export const CENTRAL_DOWN =
  'A Central não respondeu. Tente de novo em instantes.';

/**
 * O que o pacote de autenticação não faz com a Central: renovar o login, montar
 * o endereço de saída e conferir o aviso de saída. O login em si é do
 * `OidcService`.
 */
@Injectable()
export class CentralClient {
  private readonly logger = new Logger(CentralClient.name);
  private readonly issuer: string;
  private readonly clientId: string;
  private readonly clientSecret: string;
  private metadata: { value: Metadata; at: number } | null = null;
  private verifier: { jwksUri: string; value: JwtVerifier } | null = null;

  constructor(
    config: ConfigService<Env, true>,
    @Inject(CENTRAL_FETCH) private readonly fetch: typeof globalThis.fetch,
  ) {
    this.issuer = config.get('CENTRAL_ISSUER', { infer: true });
    this.clientId = config.get('CENTRAL_CLIENT_ID', { infer: true });
    this.clientSecret = config.get('CENTRAL_CLIENT_SECRET', { infer: true });
  }

  /**
   * Pergunta à Central se o login ainda vale, renovando o token. `null` quando
   * ela recusa (saiu, foi desativado, perdeu o acesso). Central fora do ar não é
   * recusa: responde 503, e a sessão fica para a próxima tentativa.
   */
  async renew(refreshToken: string): Promise<RenewedTokens | null> {
    const { token_endpoint } = await this.discover();
    const credentials = [this.clientId, this.clientSecret]
      .map(encodeURIComponent)
      .join(':');
    const response = await this.send(token_endpoint, {
      method: 'POST',
      headers: {
        accept: 'application/json',
        authorization: `Basic ${Buffer.from(credentials).toString('base64')}`,
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
      }),
    });
    const body: unknown = await response.json().catch(() => null);

    if (response.ok) {
      const renewed = refreshedSchema.safeParse(body);
      if (!renewed.success) throw this.down('resposta de renovação inválida');
      return {
        idToken: renewed.data.id_token,
        refreshToken: renewed.data.refresh_token,
      };
    }

    const refusal = refusalSchema.safeParse(body);
    if (response.status >= 500 || !refusal.success) {
      throw this.down(`a renovação respondeu ${response.status}`);
    }
    if (refusal.data.error !== 'invalid_grant') {
      // Não é a pessoa, é o cadastro: segredo trocado, sistema desativado…
      this.logger.warn(
        `A Central recusou esta aplicação: ${refusal.data.error}`,
      );
    }
    return null;
  }

  /** Para onde o navegador vai ao sair: encerra a Central e volta a `returnTo`. */
  async signOutUrl(idToken: string, returnTo: string): Promise<string> {
    const url = new URL((await this.discover()).end_session_endpoint);
    url.searchParams.set('id_token_hint', idToken);
    url.searchParams.set('post_logout_redirect_uri', returnTo);
    return url.href;
  }

  /**
   * Confere um aviso de saída (back-channel logout). Devolve de quem e de qual
   * sessão da Central ele fala, ou `null` se não for um aviso válido dela.
   */
  async readLogoutToken(
    token: string,
  ): Promise<{ sid?: string; sub?: string } | null> {
    const verifier = await this.logoutVerifier();
    let claims: JwtClaims;
    try {
      claims = await verifier.verify(token);
    } catch (error) {
      if (error instanceof JwtError) return null;
      throw this.down((error as Error).message);
    }

    const events = claims.events as Record<string, unknown> | null;
    const event = events?.[LOGOUT_EVENT];
    if (typeof event !== 'object' || event === null) return null;
    // Um ID token tem nonce; um aviso de saída, nunca. Sem esta regra, um
    // poderia passar pelo outro.
    if ('nonce' in claims) return null;

    const sid = typeof claims.sid === 'string' ? claims.sid : undefined;
    const sub = typeof claims.sub === 'string' ? claims.sub : undefined;
    return sid || sub ? { sid, sub } : null;
  }

  private async logoutVerifier(): Promise<JwtVerifier> {
    const { jwks_uri } = await this.discover();
    if (this.verifier?.jwksUri !== jwks_uri) {
      this.verifier = {
        jwksUri: jwks_uri,
        value: new JwtVerifier({
          jwks: new JwksClient(jwks_uri, { fetch: this.fetch }),
          algorithms: ['ES256'],
          type: 'logout+jwt',
          issuer: this.issuer,
          audience: this.clientId,
          required: ['iat', 'exp', 'jti', 'events'],
          clockTolerance: '30s',
          maxAge: '5m',
        }),
      };
    }
    return this.verifier.value;
  }

  /** Os endereços da Central, que ela mesma publica. Guardados por uma hora. */
  private async discover(): Promise<Metadata> {
    if (this.metadata && Date.now() - this.metadata.at < METADATA_TTL_MS) {
      return this.metadata.value;
    }
    const response = await this.send(
      `${this.issuer}/.well-known/openid-configuration`,
      { headers: { accept: 'application/json' } },
    );
    const parsed = metadataSchema.safeParse(
      await response.json().catch(() => null),
    );
    if (!parsed.success || parsed.data.issuer !== this.issuer) {
      throw this.down('a configuração publicada não é a do CENTRAL_ISSUER');
    }
    this.metadata = { value: parsed.data, at: Date.now() };
    return parsed.data;
  }

  private async send(url: string, init: RequestInit): Promise<Response> {
    try {
      return await this.fetch(url, {
        ...init,
        redirect: 'error',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      throw this.down((error as Error).message);
    }
  }

  private down(reason: string): ServiceUnavailableException {
    this.logger.error(`Central indisponível: ${reason}`);
    return new ServiceUnavailableException(CENTRAL_DOWN);
  }
}
