import { Logger, Module, type OnModuleInit } from '@nestjs/common';
import { UsersModule } from '../../users/users.module.js';
import { DevLoginController } from './dev-login.controller.js';

/** Só é carregado com `APP_ENV=DEV` (AppModule): em PROD as rotas não existem. */
@Module({
  imports: [UsersModule],
  controllers: [DevLoginController],
})
export class DevLoginModule implements OnModuleInit {
  private readonly logger = new Logger(DevLoginModule.name);

  onModuleInit(): void {
    this.logger.warn(
      'APP_ENV=DEV: entrada sem senha, com usuários fictícios. A Central não é consultada.',
    );
  }
}
