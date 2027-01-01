import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  type Relation,
} from 'typeorm';
import { Habit } from './habit.entity.js';

/**
 * Uma meta que o hábito já teve. A de agora fica em `habits.weekly_goal`; esta
 * valeu até o sábado `to`, desde a anterior a ela ou, sem outra, desde sempre.
 */
@Entity({ name: 'habit_past_goals' })
@Check('ck_habit_past_goals_weekly_goal', '"weekly_goal" BETWEEN 1 AND 7')
export class HabitPastGoal {
  @PrimaryColumn({ name: 'habit_id', type: 'uuid' })
  habitId: string;

  /** Último dia em que valeu (`AAAA-MM-DD`): sempre um sábado, fim da semana. */
  @PrimaryColumn({ name: 'to_date', type: 'date' })
  to: string;

  @Column({ name: 'weekly_goal', type: 'smallint' })
  weeklyGoal: number;

  @ManyToOne(() => Habit, (habit) => habit.pastGoals, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'habit_id' })
  // `Relation`: as duas entidades se importam, e sem ele o ESM usa a classe antes da hora.
  habit: Relation<Habit>;
}
