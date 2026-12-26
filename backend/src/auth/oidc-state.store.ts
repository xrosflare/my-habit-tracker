import { Injectable } from '@nestjs/common';
import {
  AuthenticationStorage,
  type OidcStateStore,
  type OidcTransaction,
} from '@nestjs/authentication';
import { DataSource, LessThanOrEqual } from 'typeorm';
import type { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity.js';
import { OidcStateEntity } from './oidc-state.entity.js';

/**
 * Logins em andamento no PostgreSQL: um restart da API no meio do login não o
 * perde. Segue o contrato `OidcStateStore` do `@nestjs/authentication`, conferido
 * pelo `test/stores.e2e-spec.ts`.
 */
@Injectable()
export class TypeOrmOidcStateStore implements OidcStateStore {
  constructor(
    private readonly dataSource: DataSource,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ oidcStates: this });
  }

  private get repo() {
    return this.dataSource.getRepository(OidcStateEntity);
  }

  async saveOidcState({
    state,
    createdAt,
    expiresAt,
    ...transaction
  }: OidcTransaction): Promise<void> {
    const row = { state, transaction, createdAt, expiresAt };
    await this.repo.insert(row as QueryDeepPartialEntity<OidcStateEntity>);
    // Quem desiste no meio deixa a linha para trás: sai no próximo login.
    await this.repo.delete({ expiresAt: LessThanOrEqual(createdAt) });
  }

  /** Apaga e devolve numa operação só: o mesmo retorno não serve duas vezes. */
  async consumeOidcState(state: string): Promise<OidcTransaction | undefined> {
    const { raw } = await this.repo
      .createQueryBuilder()
      .delete()
      .where({ state })
      .returning('*')
      .execute();
    const [row] = raw as {
      transaction: Omit<OidcTransaction, 'state' | 'createdAt' | 'expiresAt'>;
      created_at: Date;
      expires_at: Date;
    }[];
    if (!row) return undefined;
    return {
      ...row.transaction,
      state,
      createdAt: row.created_at,
      expiresAt: row.expires_at,
    };
  }
}
