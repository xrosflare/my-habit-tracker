import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Habit } from './habit.entity.js';

/** Tamanho máximo do motivo. O frontend mostra o mesmo limite. */
export const REASON_LIMIT = 140;

/**
 * Dias seguidos em que o hábito não pôde ser feito por um motivo de fora: faltou
 * luz, o treino foi suspenso. Pode alcançar dias que ainda não chegaram. Dois
 * períodos do mesmo hábito nunca se cruzam: quem garante é o `ExcusesService`.
 */
@Entity({ name: 'habit_excuses' })
@Index('ix_habit_excuses_habit_id_from_date', ['habitId', 'from'])
@Check('ck_habit_excuses_dates', '"from_date" <= "to_date"')
export class HabitExcuse {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'habit_id', type: 'uuid' })
  habitId: string;

  @ManyToOne(() => Habit, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'habit_id' })
  habit: Habit;

  /** Primeiro dia, no calendário da pessoa (`AAAA-MM-DD`), sem hora nem fuso. */
  @Column({ name: 'from_date', type: 'date' })
  from: string;

  /** Último dia, que também conta. */
  @Column({ name: 'to_date', type: 'date' })
  to: string;

  @Column({ type: 'varchar', length: REASON_LIMIT })
  reason: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
