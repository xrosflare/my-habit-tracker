import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SignInService } from '@nestjs/authentication';
import type { Env } from '../config/env.js';
import { toUserResponse, type UserResponse } from '../users/user.response.js';
import { UsersService } from '../users/users.service.js';

export const DEV_LOGIN_DISABLED = 'A escolha de usuário está desativada';

/** O que a tela de entrada precisa saber antes de haver sessão. */
export interface AuthOptions {
  /** Usuários que podem ser escolhidos. Vazio com DEV_LOGIN_ENABLED=false. */
  devUsers: UserResponse[];
}

/**
 * Entrada provisória: a pessoa escolhe um dos usuários de desenvolvimento, sem
 * senha. Quando a Central tiver o login único, o que muda é só quem chama
 * `signIn` (o retorno da Central); a sessão no cookie continua igual.
 */
@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly signIn: SignInService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async options(): Promise<AuthOptions> {
    if (!this.devLoginEnabled()) return { devUsers: [] };
    const users = await this.users.findDevUsers();
    return { devUsers: users.map(toUserResponse) };
  }

  /**
   * Abre a sessão do usuário escolhido. O pacote apaga a sessão anterior deste
   * navegador e recusa com 403 um pedido vindo de página de outra origem.
   */
  async devLogin(userId: string): Promise<UserResponse> {
    if (!this.devLoginEnabled()) {
      throw new ForbiddenException(DEV_LOGIN_DISABLED);
    }
    const user = await this.users.findDevUser(userId);
    if (!user) throw new NotFoundException('Usuário não encontrado');

    await this.signIn.signIn(user.id, { method: 'dev' });
    return toUserResponse(user);
  }

  /** Encerra a sessão deste navegador. Sem sessão, não há o que encerrar. */
  async logout(): Promise<void> {
    await this.signIn.signOut();
  }

  private devLoginEnabled(): boolean {
    return this.config.get('DEV_LOGIN_ENABLED', { infer: true });
  }
}
