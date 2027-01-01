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
import { User } from '../users/user.entity.js';

/**
 * Cores que um hábito pode ter: o banco guarda o nome, e o frontend decide o
 * tom em cada tema. Sem verde, âmbar nem vermelho, que são cores de status.
 */
export const HABIT_COLORS = [
  'blue',
  'teal',
  'purple',
  'pink',
  'brown',
  'slate',
] as const;
export type HabitColor = (typeof HABIT_COLORS)[number];

/**
 * Imagens que um hábito pode ter, pelo que representam: o banco guarda o nome,
 * e o frontend decide o desenho.
 */
export const HABIT_ICONS = [
  'dumbbell',
  'run',
  'bike',
  'swim',
  'ball',
  'hike',
  'heart',
  'water',
  'fruit',
  'salad',
  'medicine',
  'sleep',
  'shower',
  'no-smoking',
  'meditation',
  'prayer',
  'book',
  'study',
  'languages',
  'writing',
  'work',
  'code',
  'guitar',
  'music',
  'painting',
  'camera',
  'games',
  'cooking',
  'home',
  'plant',
  'pet',
  'savings',
  'people',
] as const;
export type HabitIcon = (typeof HABIT_ICONS)[number];

@Entity({ name: 'habits' })
@Index('uq_habits_user_id_name', ['userId', 'name'], { unique: true })
@Check('ck_habits_weekly_goal', '"weekly_goal" BETWEEN 1 AND 7')
export class Habit {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ type: 'varchar', length: 60 })
  name: string;

  /** Em quantos dias da semana a pessoa pretende fazer (1 a 7), em qualquer dia. */
  @Column({ name: 'weekly_goal', type: 'smallint' })
  weeklyGoal: number;

  @Column({ type: 'varchar', length: 16 })
  color: HabitColor;

  /** Sem imagem, o carimbo mostra a inicial do nome. */
  @Column({ type: 'varchar', length: 16, nullable: true })
  icon: HabitIcon | null;

  /**
   * Quando a pessoa parou de acompanhar o hábito; `null` enquanto ele está ativo.
   * As marcas e as justificativas continuam: só as telas do dia a dia o escondem.
   */
  @Column({ name: 'archived_at', type: 'timestamptz', nullable: true })
  archivedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
