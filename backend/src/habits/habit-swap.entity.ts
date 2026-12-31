import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  type Relation,
} from 'typeorm';
import { HabitExcuse } from './habit-excuse.entity.js';
import { Habit } from './habit.entity.js';

/** Tamanho máximo da atividade: o mesmo do nome de um hábito, que também pode vir aqui. */
export const ACTIVITY_LIMIT = 60;

/**
 * O que a pessoa fez no lugar do hábito num dia justificado: não treinou muay
 * thai, mas foi à academia. A chave (justificativa, dia) garante uma por dia.
 */
@Entity({ name: 'habit_swaps' })
export class HabitSwap {
  @PrimaryColumn({ name: 'excuse_id', type: 'uuid' })
  excuseId: string;

  /** Dia no calendário da pessoa (`AAAA-MM-DD`), dentro da justificativa. */
  @PrimaryColumn({ type: 'date' })
  date: string;

  @ManyToOne(() => HabitExcuse, (excuse) => excuse.swaps, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'excuse_id' })
  // `Relation`: as duas entidades se importam, e sem ele o ESM usa a classe antes da hora.
  excuse: Relation<HabitExcuse>;

  /** O nome do que foi feito. De um hábito da pessoa, guarda o nome do dia da troca. */
  @Column({ type: 'varchar', length: ACTIVITY_LIMIT })
  activity: string;

  /** O outro hábito da pessoa, se a troca foi por um deles. Excluí-lo mantém o nome. */
  @Column({ name: 'other_habit_id', type: 'uuid', nullable: true })
  otherHabitId: string | null;

  @ManyToOne(() => Habit, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'other_habit_id' })
  otherHabit: Habit | null;
}
