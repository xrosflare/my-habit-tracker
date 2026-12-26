import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

/**
 * Dono dos hábitos. Por enquanto só existem os usuários de desenvolvimento
 * (dev-users.ts); com o login único, cada um passa a ser ligado ao usuário da
 * Central pelo `sub` do token (veja PENDENCIAS.md).
 */
@Entity({ name: 'users' })
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 120 })
  name: string;

  /** Nome curto, único e em minúsculas. */
  @Index('uq_users_username', { unique: true })
  @Column({ type: 'varchar', length: 50 })
  username: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
