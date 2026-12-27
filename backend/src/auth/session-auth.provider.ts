import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  SessionCookieProvider,
  type SessionRecord,
} from '@nestjs/authentication';
import { z } from 'zod';
import { User } from '../users/user.entity.js';
import { UsersService } from '../users/users.service.js';
import { CentralSessions } from './central-sessions.js';

const userId = z.uuid();

/**
 * Nome do cookie de sessão. O prefixo `__Host-` obriga `Secure`, `Path=/` e
 * nenhum `Domain`; o nome próprio evita colisão com o cookie da Central e das
 * outras aplicações no mesmo `localhost`.
 */
export const SESSION_COOKIE = '__Host-habits_sid';

/**
 * Autentica pelo cookie de sessão. O pacote confere o token, a validade
 * absoluta e o tempo sem uso; aqui se confere, no máximo a cada 5 minutos, se o
 * login ainda vale na Central. Devolver `null` faz o pacote encerrar a sessão.
 */
@Injectable()
export class SessionAuth extends SessionCookieProvider<User> {
  constructor(
    private readonly users: UsersService,
    private readonly central: CentralSessions,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  protected async validate(session: SessionRecord): Promise<User | null> {
    // Um id fora do formato nunca chega ao banco (a coluna `users.id` é uuid).
    if (!userId.safeParse(session.userId).success) return null;
    if (!(await this.central.isStillValid(session.id))) return null;
    return this.users.findById(session.userId);
  }
}
