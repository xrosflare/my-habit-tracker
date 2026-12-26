import {
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import { Habit } from './habit.entity.js';

/**
 * Um dia em que o hábito foi feito. A chave (hábito, dia) garante no máximo
 * uma marca por dia: a meta semanal conta dias, não repetições.
 */
@Entity({ name: 'habit_checks' })
export class HabitCheck {
  @PrimaryColumn({ name: 'habit_id', type: 'uuid' })
  habitId: string;

  /** Dia no calendário da pessoa (`AAAA-MM-DD`), sem hora nem fuso. */
  @PrimaryColumn({ type: 'date' })
  date: string;

  @ManyToOne(() => Habit, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'habit_id' })
  habit: Habit;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
