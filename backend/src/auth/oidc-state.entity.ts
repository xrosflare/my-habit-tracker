import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/** Um login a caminho da Central: guardado na ida, apagado na volta. */
@Entity({ name: 'oidc_states' })
@Index('idx_oidc_states_expires_at', ['expiresAt'])
export class OidcStateEntity {
  /** SHA-256 do segredo que está no cookie do navegador que começou o login. */
  @PrimaryColumn({ type: 'text' })
  state: string;

  /** O resto do pedido (PKCE, nonce, página de volta), no formato do pacote. */
  @Column({ type: 'jsonb' })
  transaction: Record<string, unknown>;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;
}
