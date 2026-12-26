/**
 * Contrato dos stores de sessões (`TypeOrmSessionStore`) e de logins em
 * andamento (`TypeOrmOidcStateStore`) contra o PostgreSQL do .env, com os casos
 * oficiais do @nestjs/authentication, inclusive os de concorrência (logout,
 * rotação, uso da mesma sessão e o mesmo retorno de login ao mesmo tempo).
 * Requer o banco rodando (`npm run db:up` na raiz).
 */
import type { AuthenticationStorage } from '@nestjs/authentication';
import { authenticationStoreContract } from '@nestjs/authentication/testing';
import { DataSource, Like } from 'typeorm';
import { OidcStateEntity } from '../src/auth/oidc-state.entity.js';
import { TypeOrmOidcStateStore } from '../src/auth/oidc-state.store.js';
import { SessionEntity } from '../src/auth/session.entity.js';
import { TypeOrmSessionStore } from '../src/auth/session.store.js';
import { validateDatabaseEnv } from '../src/config/env.js';
import { buildDataSourceOptions } from '../src/database/database.options.js';

try {
  process.loadEnvFile('.env');
} catch {
  // Variáveis já definidas no ambiente.
}

/** Os casos do contrato usam ids de usuário `user-<uuid>`; os reais são UUID. */
const CONTRACT_USERS = Like('user-%');

describe('Stores do login (contrato do @nestjs/authentication)', () => {
  const dataSource = new DataSource({
    ...buildDataSourceOptions(validateDatabaseEnv(process.env)),
    // Pool com folga para que as chamadas concorrentes corram de verdade.
    extra: { max: 10 },
  });
  let sessions: TypeOrmSessionStore;
  let oidcStates: TypeOrmOidcStateStore;

  beforeAll(async () => {
    await dataSource.initialize();
    // O contrato chama o store direto; o registro no módulo não importa aqui.
    const registerSource = vi.fn();
    const storage = { registerSource } as unknown as AuthenticationStorage;
    sessions = new TypeOrmSessionStore(dataSource, storage);
    oidcStates = new TypeOrmOidcStateStore(dataSource, storage);
    expect(registerSource).toHaveBeenCalledWith({ sessions });
    expect(registerSource).toHaveBeenCalledWith({ oidcStates });
  });

  afterAll(async () => {
    // Só as sessões criadas pelo contrato: as de quem desenvolve ficam.
    await dataSource
      .getRepository(SessionEntity)
      .delete({ userId: CONTRACT_USERS });
    // E os logins de mentira: os de verdade são sempre com a Central.
    await dataSource
      .getRepository(OidcStateEntity)
      .createQueryBuilder()
      .delete()
      .where(`transaction->>'provider' IN ('google', 'github')`)
      .execute();
    await dataSource.destroy();
  });

  const cases = authenticationStoreContract(() => ({ sessions, oidcStates }), {
    contracts: ['sessions', 'oidcStates'],
    concurrent: true,
  });

  it.each(cases.map((c) => [c.name, c] as const))('%s', async (_name, c) => {
    await c.run();
  });
});
