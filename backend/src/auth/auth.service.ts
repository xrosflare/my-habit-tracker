import {
  BadGatewayException,
  BadRequestException,
  HttpException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  OidcService,
  SignInService,
  type SessionRecord,
} from '@nestjs/authentication';
import { CentralClient } from '../central/central.client.js';
import type { Env } from '../config/env.js';
import { centralLogin } from './central-login.js';
import { CentralSessions } from './central-sessions.js';

/** Nome da Central nas rotas do login (`/auth/oidc/central/...`). */
export const CENTRAL = 'central';

/** Página pública do site para onde a Central devolve quem saiu. */
export const SIGNED_OUT_PATH = '/saiu';

/** Página do site que explica um login que não terminou. */
export const LOGIN_PROBLEM_PATH = '/nao-entrou';

/** Página do site em que se escolhe um usuário fictício (`APP_ENV=DEV`). */
export const DEV_LOGIN_PATH = '/entrar';

/** Por que o login não terminou, em `?motivo=`. O site tem um texto para cada um. */
export type LoginProblem = 'central' | 'recusado' | 'expirou';

/**
 * Entrada e saída pela Central ou, com `APP_ENV=DEV`, pela tela que escolhe um
 * usuário fictício (a sessão abre no `DevLoginController`). O fluxo do login (PKCE, `state`, `nonce` e
 * conferência do ID token) é do `OidcService`; a sessão no cookie, do
 * `SignInService`.
 */
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly dev: boolean;

  constructor(
    private readonly oidc: OidcService,
    private readonly signIn: SignInService,
    private readonly centralSessions: CentralSessions,
    private readonly central: CentralClient,
    private readonly config: ConfigService<Env, true>,
  ) {
    this.dev = config.get('APP_ENV', { infer: true }) === 'DEV';
  }

  /** Leva à Central. `redirectTo` é a página de volta; só caminhos deste site valem. */
  async startLogin(redirectTo?: string): Promise<{ url: string }> {
    if (this.dev) {
      const back = redirectTo && new URLSearchParams({ voltar: redirectTo });
      return { url: DEV_LOGIN_PATH + (back ? `?${back.toString()}` : '') };
    }
    return this.orProblem(() => this.oidc.start(CENTRAL, { redirectTo }));
  }

  /** Volta da Central: confere tudo, abre a sessão e segue para a página pedida. */
  finishLogin(query: Record<string, unknown>): Promise<{ url: string }> {
    return this.orProblem(() =>
      centralLogin.capture(() => this.oidc.finish(CENTRAL, query)),
    );
  }

  /**
   * Encerra a sessão deste navegador e devolve para onde ele vai: a saída da
   * Central, que encerra o login em todas as aplicações. Sem sessão aqui, não há
   * o que encerrar lá. Se a Central não responder, a sessão continua: sair só
   * daqui deixaria a conta aberta sem a pessoa saber.
   */
  async logout(session: SessionRecord | null): Promise<{ redirectTo: string }> {
    const idToken =
      session && (await this.centralSessions.idTokenOf(session.id));
    const redirectTo = idToken
      ? await this.central.signOutUrl(idToken, this.appUrl(SIGNED_OUT_PATH))
      : SIGNED_OUT_PATH;
    await this.signIn.signOut();
    return { redirectTo: this.dev ? DEV_LOGIN_PATH : redirectTo };
  }

  /** Aviso de saída da Central: a sessão cai aqui na hora. */
  async backchannelLogout(token: string): Promise<void> {
    const target = await this.central.readLogoutToken(token);
    if (!target) throw new BadRequestException('Aviso de saída inválido');
    await this.centralSessions.end(target);
  }

  centralUrl(): string {
    if (this.dev) return DEV_LOGIN_PATH;
    return this.config.get('CENTRAL_ISSUER', { infer: true });
  }

  /**
   * O login é uma navegação: um erro em JSON deixaria a pessoa numa página de
   * código. Ela vai para a tela que explica, e o motivo real fica no log.
   */
  private async orProblem(
    step: () => Promise<{ url: string }>,
  ): Promise<{ url: string }> {
    try {
      const { url } = await step();
      return { url };
    } catch (error) {
      if (!(error instanceof HttpException)) throw error;
      this.logger.warn(`Login não concluído: ${error.message}`);
      return { url: `${LOGIN_PROBLEM_PATH}?motivo=${problemOf(error)}` };
    }
  }

  private appUrl(path: string): string {
    return new URL(path, this.config.get('APP_URL', { infer: true })).href;
  }
}

function problemOf(error: HttpException): LoginProblem {
  if (error instanceof BadGatewayException) return 'central';
  return error instanceof BadRequestException ? 'expirou' : 'recusado';
}
