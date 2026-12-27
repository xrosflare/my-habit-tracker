import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AuthenticationRegistry,
  SessionCookieProvider,
  type SessionRecord,
} from '@nestjs/authentication';
import { z } from 'zod';
import type { Env } from '../config/env.js';
import { User } from '../users/user.entity.js';
import { UsersService } from '../users/users.service.js';
import { CentralSessions } from './central-sessions.js';
import { findDevUser } from './dev/dev-users.js';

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
 *
 * A sessão de um modo não vale no outro: em DEV só entram os usuários fictícios,
 * e em PROD a sessão deles cai, porque nenhum login da Central a sustenta.
 */
@Injectable()
export class SessionAuth extends SessionCookieProvider<User> {
  constructor(
    private readonly users: UsersService,
    private readonly central: CentralSessions,
    private readonly config: ConfigService<Env, true>,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  protected async validate(session: SessionRecord): Promise<User | null> {
    // Um id fora do formato nunca chega ao banco (a coluna `users.id` é uuid).
    if (!userId.safeParse(session.userId).success) return null;
    const valid =
      this.config.get('APP_ENV', { infer: true }) === 'DEV'
        ? findDevUser(session.userId)
        : await this.central.isStillValid(session.id);
    if (!valid) return null;
    return this.users.findById(session.userId);
  }
}
