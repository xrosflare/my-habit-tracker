import { Logger, Module, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { type Env, lanUrl } from '../../config/env.js';
import { UsersModule } from '../../users/users.module.js';
import { DevLoginController } from './dev-login.controller.js';

/** Só é carregado com `APP_ENV=DEV` (AppModule): em PROD as rotas não existem. */
@Module({
  imports: [UsersModule],
  controllers: [DevLoginController],
})
export class DevLoginModule implements OnModuleInit {
  private readonly logger = new Logger(DevLoginModule.name);

  constructor(private readonly config: ConfigService<Env, true>) {}

  onModuleInit(): void {
    this.logger.warn(
      'APP_ENV=DEV: entrada sem senha, com usuários fictícios. A Central não é consultada.',
    );
    const lan = lanUrl({
      LAN_HOST: this.config.get('LAN_HOST', { infer: true }),
      HTTPS_PORT: this.config.get('HTTPS_PORT', { infer: true }),
    });
    if (lan) {
      this.logger.warn(`Aberta a quem estiver na rede local, em ${lan}`);
    }
  }
}
