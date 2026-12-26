import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { DEV_USERNAMES } from './dev-users.js';
import { UsersService } from './users.service.js';

/** Com DEV_LOGIN_ENABLED=true, garante os usuários de desenvolvimento ao iniciar. */
@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    private readonly users: UsersService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (!this.config.get('DEV_LOGIN_ENABLED', { infer: true })) return;
    await this.users.ensureDevUsers();
    this.logger.warn(
      `Entrada sem senha ativa (DEV_LOGIN_ENABLED=true): ${DEV_USERNAMES.join(', ')}. Nunca use em produção.`,
    );
  }
}
