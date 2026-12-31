import { ConflictException, NotFoundException } from '@nestjs/common';
import { Not, type EntityManager, type Repository } from 'typeorm';
import {
  EXCUSE_NOT_FOUND,
  excuseOverlap,
  ExcusesService,
} from './excuses.service.js';
import { HabitExcuse } from './habit-excuse.entity.js';
import { Habit } from './habit.entity.js';
import { HABIT_NOT_FOUND } from './habits.service.js';

const USER = 'usuario-1';
const HABIT = 'habito-1';
const EXCUSE = 'justificativa-1';

const dto = {
  reason: 'O professor suspendeu os treinos',
  from: '2026-12-30',
  to: '2027-01-05',
};
const response = { id: EXCUSE, habitId: HABIT, ...dto };
const saved = (): HabitExcuse =>
  ({
    ...response,
    createdAt: new Date(),
    updatedAt: new Date(),
  }) as HabitExcuse;

function setup() {
  const manager = {
    findOne: vi.fn().mockResolvedValue({ id: HABIT }),
    findOneBy: vi.fn().mockResolvedValue(null),
    create: vi.fn((_entity: unknown, data: object) => data),
    save: vi.fn(async (data: object) => ({ id: EXCUSE, ...data })),
    delete: vi.fn().mockResolvedValue({ affected: 1 }),
  };
  const excuses = {
    find: vi.fn().mockResolvedValue([saved()]),
    manager: {
      transaction: (run: (manager: EntityManager) => Promise<unknown>) =>
        run(manager as unknown as EntityManager),
    },
  };
  const service = new ExcusesService(
    excuses as unknown as Repository<HabitExcuse>,
  );
  return { service, excuses, manager };
}

describe('ExcusesService', () => {
  it('lista só as do usuário, sem as datas internas', async () => {
    const { service, excuses } = setup();

    await expect(service.findAll(USER)).resolves.toEqual([response]);
    expect(excuses.find).toHaveBeenCalledWith(
      expect.objectContaining({ where: { habit: { userId: USER } } }),
    );
  });

  it('cria depois de travar o hábito do dono', async () => {
    const { service, manager } = setup();

    await expect(service.create(USER, HABIT, dto)).resolves.toEqual(response);

    expect(manager.findOne).toHaveBeenCalledWith(
      Habit,
      expect.objectContaining({
        where: { id: HABIT, userId: USER },
        lock: { mode: 'for_no_key_update' },
      }),
    );
    expect(manager.create).toHaveBeenCalledWith(HabitExcuse, {
      ...dto,
      habitId: HABIT,
    });
  });

  it('hábito de outra pessoa (ou inexistente) responde 404 em tudo, sem gravar', async () => {
    const { service, manager } = setup();
    manager.findOne.mockResolvedValue(null);

    const notFound = new NotFoundException(HABIT_NOT_FOUND);
    await expect(service.create('outro', HABIT, dto)).rejects.toEqual(notFound);
    await expect(service.update('outro', HABIT, EXCUSE, dto)).rejects.toEqual(
      notFound,
    );
    await expect(service.remove('outro', HABIT, EXCUSE)).rejects.toEqual(
      notFound,
    );
    expect(manager.save).not.toHaveBeenCalled();
    expect(manager.delete).not.toHaveBeenCalled();
  });

  it('dias que já têm justificativa viram 409, dizendo quais', async () => {
    const { service, manager } = setup();
    manager.findOneBy.mockResolvedValue(saved());

    await expect(service.create(USER, HABIT, dto)).rejects.toEqual(
      new ConflictException(
        'Este hábito já tem uma justificativa de 30/12/2026 a 05/01/2027. Mude aquela ou escolha outros dias.',
      ),
    );
    expect(manager.save).not.toHaveBeenCalled();
    expect(excuseOverlap({ from: '2026-12-30', to: '2026-12-30' })).toContain(
      'uma justificativa em 30/12/2026.',
    );
  });

  it('altera sem esbarrar nela mesma', async () => {
    const { service, manager } = setup();
    manager.findOneBy.mockResolvedValueOnce(saved()).mockResolvedValue(null);
    const shorter = { ...dto, to: '2027-01-02' };

    await expect(service.update(USER, HABIT, EXCUSE, shorter)).resolves.toEqual(
      { ...response, to: '2027-01-02' },
    );

    expect(manager.findOneBy).toHaveBeenNthCalledWith(1, HabitExcuse, {
      id: EXCUSE,
      habitId: HABIT,
    });
    expect(manager.findOneBy).toHaveBeenLastCalledWith(
      HabitExcuse,
      expect.objectContaining({ habitId: HABIT, id: Not(EXCUSE) }),
    );
  });

  it('justificativa que não é deste hábito responde 404', async () => {
    const { service, manager } = setup();
    manager.delete.mockResolvedValue({ affected: 0 });

    const notFound = new NotFoundException(EXCUSE_NOT_FOUND);
    await expect(service.update(USER, HABIT, EXCUSE, dto)).rejects.toEqual(
      notFound,
    );
    await expect(service.remove(USER, HABIT, EXCUSE)).rejects.toEqual(notFound);
    expect(manager.delete).toHaveBeenCalledWith(HabitExcuse, {
      id: EXCUSE,
      habitId: HABIT,
    });
  });
});
