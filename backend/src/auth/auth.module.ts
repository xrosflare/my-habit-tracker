import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { CentralAccounts } from './central-accounts.js';
import { CentralSessions } from './central-sessions.js';
import { TypeOrmOidcStateStore } from './oidc-state.store.js';
import { SessionAuth } from './session-auth.provider.js';
import { SessionEntity } from './session.entity.js';
import { TypeOrmSessionStore } from './session.store.js';

@Module({
  imports: [UsersModule, TypeOrmModule.forFeature([SessionEntity])],
  controllers: [AuthController],
  providers: [
    AuthService,
    CentralAccounts,
    CentralSessions,
    SessionAuth,
    TypeOrmOidcStateStore,
    TypeOrmSessionStore,
  ],
})
export class AuthModule {}
