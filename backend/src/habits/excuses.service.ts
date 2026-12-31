import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Between,
  In,
  LessThanOrEqual,
  MoreThanOrEqual,
  Not,
  Repository,
  type EntityManager,
} from 'typeorm';
import type { ExcuseDto, SwapsDto } from './excuses.schemas.js';
import { HabitCheck } from './habit-check.entity.js';
import { HabitExcuse } from './habit-excuse.entity.js';
import { HabitSwap } from './habit-swap.entity.js';
import { Habit } from './habit.entity.js';
import {
  toHabitExcuseResponse,
  type HabitExcuseResponse,
} from './habit.response.js';
import { HABIT_NOT_FOUND } from './habits.service.js';

export const EXCUSE_NOT_FOUND = 'Justificativa não encontrada';
export const SWAP_OUTSIDE = 'Só dá para trocar um dia desta justificativa';
export const SWAP_ITSELF =
  'Escolha outro hábito: este é o que ficou para depois';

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
      relations: { swaps: true },
      order: { from: 'ASC', swaps: { date: 'ASC' } },
    });
    return excuses.map((excuse) => toHabitExcuseResponse(excuse, excuse.swaps));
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
      return toHabitExcuseResponse(excuse, []);
    });
  }

  /** Troca o motivo e os dias. As trocas dos dias que ficaram de fora saem junto. */
  async update(
    userId: string,
    habitId: string,
    id: string,
    dto: ExcuseDto,
  ): Promise<HabitExcuseResponse> {
    return this.excuses.manager.transaction(async (manager) => {
      await this.lockHabit(manager, userId, habitId);
      const excuse = await this.findOne(manager, habitId, id);
      await this.assertFree(manager, habitId, dto, id);
      const saved = await manager.save(Object.assign(excuse, dto));
      await manager.delete(HabitSwap, {
        excuseId: id,
        date: Not(Between(dto.from, dto.to)),
      });
      return this.withSwaps(manager, saved);
    });
  }

  /**
   * Diz o que foi feito no lugar do hábito em dias da justificativa. Trocar por
   * outro hábito da pessoa marca também esse hábito como feito nos mesmos dias;
   * desfazer a troca não desmarca, porque ele pode ter sido feito de todo jeito.
   */
  async setSwaps(
    userId: string,
    habitId: string,
    id: string,
    { dates, activity, otherHabitId }: SwapsDto,
  ): Promise<HabitExcuseResponse> {
    return this.excuses.manager.transaction(async (manager) => {
      await this.lockHabit(manager, userId, habitId);
      const excuse = await this.findOne(manager, habitId, id);
      if (dates.some((date) => date < excuse.from || date > excuse.to)) {
        throw new BadRequestException(SWAP_OUTSIDE);
      }
      if (otherHabitId === habitId) throw new BadRequestException(SWAP_ITSELF);

      const name = otherHabitId
        ? await this.nameOfOther(manager, userId, otherHabitId)
        : activity;
      await manager.delete(HabitSwap, { excuseId: id, date: In(dates) });
      if (name) {
        await manager.insert(
          HabitSwap,
          dates.map((date) => ({
            excuseId: id,
            date,
            activity: name,
            otherHabitId: otherHabitId ?? null,
          })),
        );
      }
      if (otherHabitId) {
        await manager
          .createQueryBuilder()
          .insert()
          .into(HabitCheck)
          .values(dates.map((date) => ({ habitId: otherHabitId, date })))
          .orIgnore()
          .execute();
      }
      return this.withSwaps(manager, excuse);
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

  private async findOne(
    manager: EntityManager,
    habitId: string,
    id: string,
  ): Promise<HabitExcuse> {
    const excuse = await manager.findOneBy(HabitExcuse, { id, habitId });
    if (!excuse) throw new NotFoundException(EXCUSE_NOT_FOUND);
    return excuse;
  }

  private async withSwaps(
    manager: EntityManager,
    excuse: HabitExcuse,
  ): Promise<HabitExcuseResponse> {
    const swaps = await manager.find(HabitSwap, {
      where: { excuseId: excuse.id },
      order: { date: 'ASC' },
    });
    return toHabitExcuseResponse(excuse, swaps);
  }

  /** O nome do outro hábito, que não pode ser excluído enquanto a troca é gravada. */
  private async nameOfOther(
    manager: EntityManager,
    userId: string,
    id: string,
  ): Promise<string> {
    const habit = await manager.findOne(Habit, {
      select: { id: true, name: true },
      where: { id, userId },
      lock: { mode: 'for_key_share' },
    });
    if (!habit) throw new NotFoundException(HABIT_NOT_FOUND);
    return habit.name;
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
