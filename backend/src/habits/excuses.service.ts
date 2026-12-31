import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  LessThanOrEqual,
  MoreThanOrEqual,
  Not,
  Repository,
  type EntityManager,
} from 'typeorm';
import type { ExcuseDto } from './excuses.schemas.js';
import { HabitExcuse } from './habit-excuse.entity.js';
import { Habit } from './habit.entity.js';
import {
  toHabitExcuseResponse,
  type HabitExcuseResponse,
} from './habit.response.js';
import { HABIT_NOT_FOUND } from './habits.service.js';

export const EXCUSE_NOT_FOUND = 'Justificativa não encontrada';

/** "2026-12-30" → "30/12/2026". */
const formatDate = (date: string) => date.split('-').reverse().join('/');

export function excuseOverlap({ from, to }: { from: string; to: string }) {
  const period =
    from === to
      ? `em ${formatDate(from)}`
      : `de ${formatDate(from)} a ${formatDate(to)}`;
  return `Este hábito já tem uma justificativa ${period}. Mude aquela ou escolha outros dias.`;
}

/**
 * Justificativas dos hábitos de um usuário. Como no `HabitsService`, todo método
 * recebe o dono e filtra por ele: o que é de outra pessoa responde 404.
 */
@Injectable()
export class ExcusesService {
  constructor(
    @InjectRepository(HabitExcuse)
    private readonly excuses: Repository<HabitExcuse>,
  ) {}

  /** Todas, de todos os hábitos: são poucas, e as telas trocam de mês sem buscar de novo. */
  async findAll(userId: string): Promise<HabitExcuseResponse[]> {
    const excuses = await this.excuses.find({
      where: { habit: { userId } },
      order: { from: 'ASC' },
    });
    return excuses.map(toHabitExcuseResponse);
  }

  async create(
    userId: string,
    habitId: string,
    dto: ExcuseDto,
  ): Promise<HabitExcuseResponse> {
    return this.excuses.manager.transaction(async (manager) => {
      await this.lockHabit(manager, userId, habitId);
      await this.assertFree(manager, habitId, dto);
      const excuse = await manager.save(
        manager.create(HabitExcuse, { ...dto, habitId }),
      );
      return toHabitExcuseResponse(excuse);
    });
  }

  async update(
    userId: string,
    habitId: string,
    id: string,
    dto: ExcuseDto,
  ): Promise<HabitExcuseResponse> {
    return this.excuses.manager.transaction(async (manager) => {
      await this.lockHabit(manager, userId, habitId);
      const excuse = await manager.findOneBy(HabitExcuse, { id, habitId });
      if (!excuse) throw new NotFoundException(EXCUSE_NOT_FOUND);
      await this.assertFree(manager, habitId, dto, id);
      return toHabitExcuseResponse(
        await manager.save(Object.assign(excuse, dto)),
      );
    });
  }

  async remove(userId: string, habitId: string, id: string): Promise<void> {
    await this.excuses.manager.transaction(async (manager) => {
      await this.lockHabit(manager, userId, habitId);
      const { affected } = await manager.delete(HabitExcuse, { id, habitId });
      if (!affected) throw new NotFoundException(EXCUSE_NOT_FOUND);
    });
  }

  /**
   * Confere o dono e trava o hábito até o fim da transação: dois pedidos ao mesmo
   * tempo, como um clique duplo, passariam os dois por `assertFree`.
   */
  private async lockHabit(
    manager: EntityManager,
    userId: string,
    habitId: string,
  ): Promise<void> {
    const habit = await manager.findOne(Habit, {
      select: { id: true },
      where: { id: habitId, userId },
      lock: { mode: 'for_no_key_update' },
    });
    if (!habit) throw new NotFoundException(HABIT_NOT_FOUND);
  }

  /** Um dia tem no máximo uma justificativa por hábito: sem isso, contaria duas vezes. */
  private async assertFree(
    manager: EntityManager,
    habitId: string,
    { from, to }: ExcuseDto,
    ownId?: string,
  ): Promise<void> {
    const other = await manager.findOneBy(HabitExcuse, {
      habitId,
      from: LessThanOrEqual(to),
      to: MoreThanOrEqual(from),
      ...(ownId && { id: Not(ownId) }),
    });
    if (other) throw new ConflictException(excuseOverlap(other));
  }
}
