import { Injectable, Logger } from '@nestjs/common';
import {
  AuthenticationRegistry,
  OidcAccountResolver,
  type OAuthTokens,
  type OidcProfile,
} from '@nestjs/authentication';
import { z } from 'zod';
import { UsersService } from '../users/users.service.js';
import { centralLogin } from './central-login.js';

const claimsSchema = z.object({
  sub: z.uuid(),
  sid: z.string().min(1),
  name: z.string().min(1),
  preferred_username: z.string().min(1).optional(),
});

/**
 * Quem a Central mandou, no banco daqui. Ela já decidiu que a pessoa pode
 * entrar; aqui só se guarda o nome, para mostrar, e o id dela, que é dono dos
 * hábitos.
 */
@Injectable()
export class CentralAccounts extends OidcAccountResolver {
  private readonly logger = new Logger(CentralAccounts.name);

  constructor(
    private readonly users: UsersService,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerHandler('oidc', this);
  }

  async resolveUser(
    profile: OidcProfile,
    { idToken, refreshToken }: OAuthTokens,
  ): Promise<{ id: string } | null> {
    const claims = claimsSchema.safeParse(profile.claims);
    // Sem o refresh token não dá para perguntar depois se o login ainda vale.
    if (!claims.success || !idToken || !refreshToken) {
      this.logger.error(
        'A Central respondeu um login sem os dados do contrato (INTEGRACAO.md)',
      );
      return null;
    }

    const { sub, sid, name, preferred_username } = claims.data;
    await this.users.saveFromCentral({
      id: sub,
      name,
      username: preferred_username ?? null,
    });
    centralLogin.set({ sid, idToken, refreshToken });
    return { id: sub };
  }
}
