import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, IsNull, Repository } from 'typeorm';
import {
  isPgError,
  PG_FOREIGN_KEY_VIOLATION,
  PG_UNIQUE_VIOLATION,
} from '../database/pg-errors.js';
import { HabitCheck } from './habit-check.entity.js';
import { Habit } from './habit.entity.js';
import {
  toHabitCheckResponse,
  toHabitResponse,
  type HabitCheckResponse,
  type HabitHistoryResponse,
  type HabitResponse,
  type MonthCount,
} from './habit.response.js';
import type {
  ChecksQuery,
  CreateHabitDto,
  UpdateHabitDto,
} from './habits.schemas.js';

export const HABIT_NOT_FOUND = 'Hábito não encontrado';
export const HABIT_NAME_TAKEN = 'Você já tem um hábito com esse nome';
export const HABIT_NAME_ARCHIVED =
  'Você já tem um hábito arquivado com esse nome. Reative-o na Visão do ano ou use outro nome.';

/**
 * Hábitos e marcas de um usuário. Todo método recebe o dono e filtra por ele:
 * o hábito de outra pessoa responde 404, como se não existisse.
 */
@Injectable()
export class HabitsService {
  constructor(
    @InjectRepository(Habit) private readonly habits: Repository<Habit>,
    @InjectRepository(HabitCheck)
    private readonly checks: Repository<HabitCheck>,
  ) {}

  async findAll(userId: string): Promise<HabitResponse[]> {
    const habits = await this.habits.find({
      where: { userId },
      order: { createdAt: 'ASC' },
    });
    return habits.map(toHabitResponse);
  }

  async create(userId: string, dto: CreateHabitDto): Promise<HabitResponse> {
    try {
      const habit = await this.habits.save(
        this.habits.create({
          userId,
          name: dto.name,
          weeklyGoal: dto.weeklyGoal,
          color: dto.color,
          icon: dto.icon ?? null,
        }),
      );
      return toHabitResponse(habit);
    } catch (error) {
      throw await this.mapWriteError(error, userId, dto.name);
    }
  }

  async update(
    userId: string,
    id: string,
    dto: UpdateHabitDto,
  ): Promise<HabitResponse> {
    if (Object.keys(dto).length > 0) {
      let affected: number | undefined;
      try {
        ({ affected } = await this.habits.update({ id, userId }, dto));
      } catch (error) {
        throw await this.mapWriteError(error, userId, dto.name);
      }
      if (!affected) throw new NotFoundException(HABIT_NOT_FOUND);
    }
    const habit = await this.habits.findOneBy({ id, userId });
    if (!habit) throw new NotFoundException(HABIT_NOT_FOUND);
    return toHabitResponse(habit);
  }

  /** Exclui o hábito e, em cascata no banco, todas as marcas dele. */
  async remove(userId: string, id: string): Promise<void> {
    const { affected } = await this.habits.delete({ id, userId });
    if (!affected) throw new NotFoundException(HABIT_NOT_FOUND);
  }

  /** Arquiva o hábito. Repetir não muda nada: vale a data da primeira vez. */
  async archive(userId: string, id: string): Promise<void> {
    const { affected } = await this.habits.update(
      { id, userId, archivedAt: IsNull() },
      { archivedAt: new Date() },
    );
    if (!affected) await this.assertOwner(userId, id);
  }

  /** Volta a acompanhar o hábito, com tudo o que ele já tinha. */
  async unarchive(userId: string, id: string): Promise<void> {
    const { affected } = await this.habits.update(
      { id, userId },
      { archivedAt: null },
    );
    if (!affected) throw new NotFoundException(HABIT_NOT_FOUND);
  }

  /** Marcas de todos os hábitos do usuário no intervalo, com as pontas. */
  async findChecks(
    userId: string,
    { from, to }: ChecksQuery,
  ): Promise<HabitCheckResponse[]> {
    const checks = await this.checks.find({
      where: { habit: { userId }, date: Between(from, to) },
      order: { date: 'ASC' },
    });
    return checks.map(toHabitCheckResponse);
  }

  /**
   * A história de cada hábito: quando foi criado e quantos dias foi feito em
   * cada mês, desde a primeira marca. Vem tudo de uma vez (no máximo doze
   * linhas por ano e hábito), e a tela troca de ano sem buscar de novo.
   */
  async findHistory(userId: string): Promise<HabitHistoryResponse[]> {
    const [habits, counts] = await Promise.all([
      this.habits.find({ where: { userId }, order: { createdAt: 'ASC' } }),
      this.checks
        .createQueryBuilder('mark')
        .innerJoin('mark.habit', 'habit')
        .select('mark.habitId', 'habitId')
        .addSelect(`to_char(mark.date, 'YYYY-MM')`, 'month')
        .addSelect('COUNT(*)::int', 'count')
        .where('habit.userId = :userId', { userId })
        .groupBy('mark.habitId')
        .addGroupBy('month')
        .orderBy('month', 'ASC')
        .getRawMany<MonthCount & { habitId: string }>(),
    ]);
    return habits.map((habit) => ({
      ...toHabitResponse(habit),
      createdAt: habit.createdAt.toISOString(),
      months: counts
        .filter((item) => item.habitId === habit.id)
        .map(({ month, count }) => ({ month, count })),
    }));
  }

  /** Marca o dia. Repetir não muda nada: continua uma marca só. */
  async check(userId: string, habitId: string, date: string): Promise<void> {
    await this.assertOwner(userId, habitId);
    try {
      await this.checks
        .createQueryBuilder()
        .insert()
        .values({ habitId, date })
        .orIgnore()
        .execute();
    } catch (error) {
      // O hábito foi excluído entre a conferência e a gravação.
      if (isPgError(error, PG_FOREIGN_KEY_VIOLATION)) {
        throw new NotFoundException(HABIT_NOT_FOUND);
      }
      throw error;
    }
  }

  /** Desmarca o dia. Um dia que já estava sem marca fica como está. */
  async uncheck(userId: string, habitId: string, date: string): Promise<void> {
    await this.assertOwner(userId, habitId);
    await this.checks.delete({ habitId, date });
  }

  private async assertOwner(userId: string, id: string): Promise<void> {
    if (!(await this.habits.existsBy({ id, userId }))) {
      throw new NotFoundException(HABIT_NOT_FOUND);
    }
  }

  /** Um nome repetido vira 409, e diz se quem o usa está arquivado, fora da vista. */
  private async mapWriteError(
    error: unknown,
    userId: string,
    name: string | undefined,
  ): Promise<unknown> {
    if (!isPgError(error, PG_UNIQUE_VIOLATION)) return error;
    const other = await this.habits.findOneBy({ userId, name });
    return new ConflictException(
      other?.archivedAt ? HABIT_NAME_ARCHIVED : HABIT_NAME_TAKEN,
    );
  }
}
