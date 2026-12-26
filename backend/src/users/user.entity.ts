import { Column, CreateDateColumn, Entity, PrimaryColumn } from 'typeorm';

/**
 * Dono dos hábitos: alguém que já entrou pela Central. Quem pode entrar é
 * decisão dela; aqui não há senha, e-mail nem papel.
 */
@Entity({ name: 'users' })
export class User {
  /** O id do usuário na Central (`sub`): não muda, ao contrário do nome e do e-mail. */
  @PrimaryColumn({ type: 'uuid' })
  id: string;

  /** Cópia do último login, só para mostrar. */
  @Column({ type: 'varchar', length: 120 })
  name: string;

  /**
   * Cópia do último login. Opcional na Central, e sem índice único aqui: um nome
   * liberado lá pode passar a outra pessoa antes de a primeira voltar.
   */
  @Column({ type: 'varchar', length: 50, nullable: true })
  username: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
