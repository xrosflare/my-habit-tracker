import { Module } from '@nestjs/common';
import { AuthenticationModule } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { ConditionalModule, ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module.js';
import './auth/authentication.types.js';
import { CENTRAL } from './auth/auth.service.js';
import { DevLoginModule } from './auth/dev/dev-login.module.js';
import { SESSION_COOKIE } from './auth/session-auth.provider.js';
import { CENTRAL_FETCH } from './central/central.fetch.js';
import { CentralModule } from './central/central.module.js';
import { validateEnv, type Env } from './config/env.js';
import { buildDataSourceOptions } from './database/database.options.js';
import { HabitsModule } from './habits/habits.module.js';
import { HealthController } from './health/health.controller.js';
import { RateLimitModule } from './security/rate-limit.module.js';
import { UsersModule } from './users/users.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate: validateEnv,
    }),

    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        ...buildDataSourceOptions({
          DB_HOST: config.get('DB_HOST', { infer: true }),
          DB_PORT: config.get('DB_PORT', { infer: true }),
          DB_USER: config.get('DB_USER', { infer: true }),
          DB_PASSWORD: config.get('DB_PASSWORD', { infer: true }),
          DB_NAME: config.get('DB_NAME', { infer: true }),
          DB_SSL: config.get('DB_SSL', { infer: true }),
        }),
        // Aplica as migrations pendentes ao iniciar.
        migrationsRun: true,
      }),
    }),

    CentralModule,

    // A ordem importa: autenticação → autorização → rate limit (guards globais).
    AuthenticationModule.forRootAsync({
      inject: [ConfigService, CENTRAL_FETCH],
      useFactory: (
        config: ConfigService<Env, true>,
        centralFetch: typeof fetch,
      ) => ({
        // Sessão no servidor, em cookie HttpOnly: sair encerra na hora, e ela
        // também acaba depois de SESSION_IDLE_TTL sem uso ou de
        // SESSION_ABSOLUTE_TTL desde o login. As sessões ficam no PostgreSQL
        // (TypeOrmSessionStore).
        session: {
          cookieName: SESSION_COOKIE,
          idleTtl: config.get('SESSION_IDLE_TTL', { infer: true }),
          absoluteTtl: config.get('SESSION_ABSOLUTE_TTL', { infer: true }),
          // Páginas de outra origem que podem usar o cookie (as mesmas do CORS).
          trustedOrigins: config.get('CORS_ORIGINS', { infer: true }),
        },
        // Login pela Central: OpenID Connect com PKCE. O pacote confere a
        // assinatura do ID token, `iss`, `aud`, `exp` e `nonce`.
        oidc: {
          callbackUrl: `${config.get('APP_URL', { infer: true })}/api/auth/oidc/:provider/callback`,
          providers: {
            [CENTRAL]: {
              issuer: config.get('CENTRAL_ISSUER', { infer: true }),
              clientId: config.get('CENTRAL_CLIENT_ID', { infer: true }),
              clientSecret: config.get('CENTRAL_CLIENT_SECRET', {
                infer: true,
              }),
              scopes: ['openid', 'profile'],
              idTokenAlgorithms: ['ES256'],
            },
          },
          fetch: centralFetch,
        },
      }),
    }),
    AuthorizationModule.forRoot(),
    RateLimitModule,

    UsersModule,
    HabitsModule,
    AuthModule,
    ConditionalModule.registerWhen(
      DevLoginModule,
      (env) => env.APP_ENV === 'DEV',
      { debug: false },
    ),
  ],
  controllers: [HealthController],
})
export class AppModule {}
