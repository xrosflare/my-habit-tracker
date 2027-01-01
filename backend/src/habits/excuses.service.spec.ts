import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Between, In, Not, type EntityManager, type Repository } from 'typeorm';
import {
  EXCUSE_NOT_FOUND,
  excuseOverlap,
  ExcusesService,
  SWAP_ITSELF,
  SWAP_OUTSIDE,
} from './excuses.service.js';
import { HabitExcuse } from './habit-excuse.entity.js';
import { HabitSwap } from './habit-swap.entity.js';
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
const response = { id: EXCUSE, habitId: HABIT, ...dto, swaps: [] };
const saved = (): HabitExcuse =>
  ({
    id: EXCUSE,
    habitId: HABIT,
    ...dto,
    swaps: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  }) as unknown as HabitExcuse;

const OTHER = 'habito-2';
const swap = {
  date: '2026-12-30',
  activity: 'Pular corda',
  otherHabitId: null,
};

function setup() {
  const insert = {
    insert: vi.fn().mockReturnThis(),
    into: vi.fn().mockReturnThis(),
    values: vi.fn().mockReturnThis(),
    orIgnore: vi.fn().mockReturnThis(),
    execute: vi.fn().mockResolvedValue(undefined),
  };
  const manager = {
    findOne: vi.fn().mockResolvedValue({ id: HABIT }),
    findOneBy: vi.fn().mockResolvedValue(null),
    find: vi.fn().mockResolvedValue([]),
    insert: vi.fn().mockResolvedValue(undefined),
    createQueryBuilder: vi.fn(() => insert),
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
  return { service, excuses, manager, insert };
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

  it('encurtar a justificativa apaga as trocas dos dias que saíram', async () => {
    const { service, manager } = setup();
    manager.findOneBy.mockResolvedValueOnce(saved()).mockResolvedValue(null);

    await service.update(USER, HABIT, EXCUSE, { ...dto, to: '2027-01-02' });

    expect(manager.delete).toHaveBeenCalledExactlyOnceWith(HabitSwap, {
      excuseId: EXCUSE,
      date: Not(Between('2026-12-30', '2027-01-02')),
    });
  });

  it('troca por uma atividade escrita, no lugar da troca que o dia tinha', async () => {
    const { service, manager, insert } = setup();
    manager.findOneBy.mockResolvedValue(saved());
    manager.find.mockResolvedValue([{ excuseId: EXCUSE, ...swap }]);

    await expect(
      service.setSwaps(USER, HABIT, EXCUSE, {
        dates: [swap.date],
        activity: swap.activity,
      }),
    ).resolves.toEqual({ ...response, swaps: [swap] });

    expect(manager.delete).toHaveBeenCalledWith(HabitSwap, {
      excuseId: EXCUSE,
      date: In([swap.date]),
    });
    expect(manager.insert).toHaveBeenCalledWith(HabitSwap, [
      { excuseId: EXCUSE, ...swap },
    ]);
    // Uma atividade solta não mexe em hábito nenhum.
    expect(insert.execute).not.toHaveBeenCalled();
  });

  it('troca por outro hábito da pessoa: guarda o nome e marca o dia nele', async () => {
    const { service, manager, insert } = setup();
    manager.findOneBy.mockResolvedValue(saved());
    manager.findOne
      .mockResolvedValueOnce({ id: HABIT })
      .mockResolvedValueOnce({ id: OTHER, name: 'Academia' });

    await service.setSwaps(USER, HABIT, EXCUSE, {
      dates: ['2026-12-30', '2026-12-31'],
      otherHabitId: OTHER,
    });

    expect(manager.findOne).toHaveBeenLastCalledWith(
      Habit,
      expect.objectContaining({ where: { id: OTHER, userId: USER } }),
    );
    expect(manager.insert).toHaveBeenCalledWith(
      HabitSwap,
      ['2026-12-30', '2026-12-31'].map((date) => ({
        excuseId: EXCUSE,
        date,
        activity: 'Academia',
        otherHabitId: OTHER,
      })),
    );
    expect(insert.values).toHaveBeenCalledWith([
      { habitId: OTHER, date: '2026-12-30' },
      { habitId: OTHER, date: '2026-12-31' },
    ]);
    expect(insert.orIgnore).toHaveBeenCalled();
  });

  it('desfazer a troca só apaga: nenhum hábito é desmarcado', async () => {
    const { service, manager, insert } = setup();
    manager.findOneBy.mockResolvedValue(saved());

    await service.setSwaps(USER, HABIT, EXCUSE, { dates: [swap.date] });

    expect(manager.delete).toHaveBeenCalledExactlyOnceWith(
      HabitSwap,
      expect.anything(),
    );
    expect(manager.insert).not.toHaveBeenCalled();
    expect(insert.execute).not.toHaveBeenCalled();
  });

  it('recusa trocar dia de fora da justificativa ou pelo próprio hábito', async () => {
    const { service, manager } = setup();
    manager.findOneBy.mockResolvedValue(saved());

    await expect(
      service.setSwaps(USER, HABIT, EXCUSE, {
        dates: ['2026-12-30', '2026-12-29'],
        activity: 'Pular corda',
      }),
    ).rejects.toEqual(new BadRequestException(SWAP_OUTSIDE));
    await expect(
      service.setSwaps(USER, HABIT, EXCUSE, {
        dates: ['2026-12-30'],
        otherHabitId: HABIT,
      }),
    ).rejects.toEqual(new BadRequestException(SWAP_ITSELF));
    expect(manager.delete).not.toHaveBeenCalled();
  });

  it('trocar pelo hábito de outra pessoa responde 404, sem apagar a troca que havia', async () => {
    const { service, manager } = setup();
    manager.findOneBy.mockResolvedValue(saved());
    manager.findOne
      .mockResolvedValueOnce({ id: HABIT })
      .mockResolvedValueOnce(null);

    await expect(
      service.setSwaps(USER, HABIT, EXCUSE, {
        dates: ['2026-12-30'],
        otherHabitId: 'de-outra-pessoa',
      }),
    ).rejects.toEqual(new NotFoundException(HABIT_NOT_FOUND));
    expect(manager.delete).not.toHaveBeenCalled();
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
