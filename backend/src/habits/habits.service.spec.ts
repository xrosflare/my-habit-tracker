import { ConflictException, NotFoundException } from '@nestjs/common';
import {
  IsNull,
  QueryFailedError,
  type EntityManager,
  type Repository,
} from 'typeorm';
import type { HabitCheck } from './habit-check.entity.js';
import { HabitPastGoal } from './habit-past-goal.entity.js';
import { Habit } from './habit.entity.js';
import {
  HABIT_NAME_ARCHIVED,
  HABIT_NAME_TAKEN,
  HABIT_NOT_FOUND,
  HabitsService,
} from './habits.service.js';

const USER = 'usuario-1';
const HABIT = 'habito-1';

const habit = {
  id: HABIT,
  userId: USER,
  name: 'Academia',
  weeklyGoal: 3,
  color: 'blue',
  icon: 'dumbbell',
  archivedAt: null,
  pastGoals: [{ habitId: HABIT, to: '2026-05-02', weeklyGoal: 2 }],
  createdAt: new Date('2026-03-03T12:00:00Z'),
  updatedAt: new Date(),
} as Habit;

const pgError = (code: string) =>
  new QueryFailedError('INSERT', [], Object.assign(new Error('pg'), { code }));

function setup() {
  const insert = {
    insert: vi.fn().mockReturnThis(),
    values: vi.fn().mockReturnThis(),
    orIgnore: vi.fn().mockReturnThis(),
    execute: vi.fn().mockResolvedValue(undefined),
  };
  const insertGoal = {
    insert: vi.fn().mockReturnThis(),
    into: vi.fn().mockReturnThis(),
    values: vi.fn().mockReturnThis(),
    orIgnore: vi.fn().mockReturnThis(),
    execute: vi.fn().mockResolvedValue(undefined),
  };
  const manager = {
    findOne: vi.fn().mockResolvedValue(habit),
    findOneOrFail: vi.fn().mockResolvedValue(habit),
    update: vi.fn().mockResolvedValue({ affected: 1 }),
    createQueryBuilder: vi.fn(() => insertGoal),
  };
  const habits = {
    manager: {
      transaction: (run: (manager: EntityManager) => Promise<unknown>) =>
        run(manager as unknown as EntityManager),
    },
    find: vi.fn().mockResolvedValue([habit]),
    create: vi.fn((data: Partial<Habit>) => data),
    save: vi.fn(async (data: Partial<Habit>) => ({ ...data, id: HABIT })),
    update: vi.fn().mockResolvedValue({ affected: 1 }),
    delete: vi.fn().mockResolvedValue({ affected: 1 }),
    findOneBy: vi.fn().mockResolvedValue(habit),
    existsBy: vi.fn().mockResolvedValue(true),
  };
  const checks = {
    find: vi.fn().mockResolvedValue([]),
    delete: vi.fn().mockResolvedValue({ affected: 1 }),
    createQueryBuilder: vi.fn(() => insert),
  };
  const service = new HabitsService(
    habits as unknown as Repository<Habit>,
    checks as unknown as Repository<HabitCheck>,
  );
  return { service, habits, checks, insert, manager, insertGoal };
}

describe('HabitsService', () => {
  it('lista só os hábitos do usuário, sem expor o dono nem as datas internas', async () => {
    const { service, habits } = setup();

    await expect(service.findAll(USER)).resolves.toEqual([
      {
        id: HABIT,
        name: 'Academia',
        weeklyGoal: 3,
        // Sem o id do hábito, que é interno da tabela.
        pastGoals: [{ to: '2026-05-02', weeklyGoal: 2 }],
        color: 'blue',
        icon: 'dumbbell',
        archivedAt: null,
      },
    ]);
    expect(habits.find).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: USER } }),
    );
  });

  it('a história junta a criação e a contagem por mês de cada hábito', async () => {
    const { service, habits, checks } = setup();
    const other = Object.assign({}, habit, { id: 'habito-2', name: 'Leitura' });
    habits.find.mockResolvedValue([habit, other]);
    const query = {
      innerJoin: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      addSelect: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      groupBy: vi.fn().mockReturnThis(),
      addGroupBy: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockReturnThis(),
      getRawMany: vi.fn().mockResolvedValue([
        { habitId: HABIT, month: '2026-03', count: 4 },
        { habitId: HABIT, month: '2026-04', count: 9 },
      ]),
    };
    checks.createQueryBuilder.mockReturnValue(query as never);

    await expect(service.findHistory(USER)).resolves.toEqual([
      {
        id: HABIT,
        name: 'Academia',
        weeklyGoal: 3,
        pastGoals: [{ to: '2026-05-02', weeklyGoal: 2 }],
        color: 'blue',
        icon: 'dumbbell',
        archivedAt: null,
        createdAt: '2026-03-03T12:00:00.000Z',
        months: [
          { month: '2026-03', count: 4 },
          { month: '2026-04', count: 9 },
        ],
      },
      expect.objectContaining({ id: 'habito-2', months: [] }),
    ]);
    expect(habits.find).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: USER } }),
    );
    expect(query.where).toHaveBeenCalledWith('habit.userId = :userId', {
      userId: USER,
    });
  });

  it('cria o hábito para o usuário da sessão', async () => {
    const { service, habits } = setup();

    await service.create(USER, {
      name: 'Leitura',
      weeklyGoal: 5,
      color: 'pink',
      icon: 'book',
    });

    expect(habits.create).toHaveBeenCalledWith({
      userId: USER,
      name: 'Leitura',
      weeklyGoal: 5,
      color: 'pink',
      icon: 'book',
    });
  });

  it('sem imagem escolhida, grava o hábito sem ela', async () => {
    const { service, habits } = setup();

    await service.create(USER, { name: 'Ler', weeklyGoal: 5, color: 'pink' });

    expect(habits.create).toHaveBeenCalledWith(
      expect.objectContaining({ icon: null }),
    );
  });

  it('nome repetido vira 409, ao criar e ao editar', async () => {
    const { service, habits, manager } = setup();
    habits.save.mockRejectedValue(pgError('23505'));
    manager.update.mockRejectedValue(pgError('23505'));

    const conflict = new ConflictException(HABIT_NAME_TAKEN);
    await expect(
      service.create(USER, { name: 'Academia', weeklyGoal: 1, color: 'blue' }),
    ).rejects.toEqual(conflict);
    await expect(
      service.update(USER, HABIT, { name: 'Academia' }),
    ).rejects.toEqual(conflict);
  });

  it('se quem usa o nome está arquivado, o 409 diz isso', async () => {
    const { service, habits } = setup();
    habits.save.mockRejectedValue(pgError('23505'));
    habits.findOneBy.mockResolvedValue(
      Object.assign({}, habit, { archivedAt: new Date() }),
    );

    await expect(
      service.create(USER, { name: 'Academia', weeklyGoal: 1, color: 'blue' }),
    ).rejects.toEqual(new ConflictException(HABIT_NAME_ARCHIVED));
    expect(habits.findOneBy).toHaveBeenCalledWith({
      userId: USER,
      name: 'Academia',
    });
  });

  it('a lista traz os arquivados, com a data', async () => {
    const { service, habits } = setup();
    const archivedAt = new Date('2026-12-31T12:00:00Z');
    habits.find.mockResolvedValue([Object.assign({}, habit, { archivedAt })]);

    await expect(service.findAll(USER)).resolves.toMatchObject([
      { id: HABIT, archivedAt: '2026-12-31T12:00:00.000Z' },
    ]);
  });

  it('arquiva só o que está ativo, e reativa, filtrando pelo dono', async () => {
    const { service, habits } = setup();

    await service.archive(USER, HABIT);
    await service.unarchive(USER, HABIT);

    const own = { id: HABIT, userId: USER };
    expect(habits.update.mock.calls).toEqual([
      // Repetir não troca a data da primeira vez.
      [{ ...own, archivedAt: IsNull() }, { archivedAt: expect.any(Date) }],
      [own, { archivedAt: null }],
    ]);
  });

  it('arquivar de novo não falha', async () => {
    const { service, habits } = setup();
    habits.update.mockResolvedValue({ affected: 0 });

    await expect(service.archive(USER, HABIT)).resolves.toBeUndefined();
    expect(habits.existsBy).toHaveBeenCalledWith({ id: HABIT, userId: USER });
  });

  it('edita e exclui filtrando pelo dono', async () => {
    const { service, habits, manager } = setup();

    await service.update(USER, HABIT, { weeklyGoal: 4, today: '2026-12-31' });
    await service.remove(USER, HABIT);

    const own = { id: HABIT, userId: USER };
    expect(manager.findOne).toHaveBeenCalledWith(Habit, {
      where: own,
      lock: { mode: 'for_no_key_update' },
    });
    // O `today` só escolhe a semana: não é uma coluna do hábito.
    expect(manager.update).toHaveBeenCalledWith(
      Habit,
      { id: HABIT },
      { weeklyGoal: 4 },
    );
    expect(habits.delete).toHaveBeenCalledWith(own);
  });

  it.each([
    ['numa quinta', '2026-12-31', '2026-12-26'],
    ['no domingo, primeiro dia da semana', '2026-12-27', '2026-12-26'],
    ['no sábado, último dia dela', '2027-01-02', '2026-12-26'],
  ])(
    'mudar a meta %s guarda a antiga até o sábado anterior',
    async (_, today, to) => {
      const { service, insertGoal } = setup();

      await service.update(USER, HABIT, { weeklyGoal: 5, today });

      expect(insertGoal.into).toHaveBeenCalledWith(HabitPastGoal);
      expect(insertGoal.values).toHaveBeenCalledWith({
        habitId: HABIT,
        to,
        weeklyGoal: 3,
      });
      // Outra mudança na mesma semana: fica a que valia antes dela.
      expect(insertGoal.orIgnore).toHaveBeenCalled();
    },
  );

  it('sem o dia da pessoa, usa o do servidor', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-31T15:00:00Z') });
    const { service, insertGoal } = setup();

    await service.update(USER, HABIT, { weeklyGoal: 5 });

    expect(insertGoal.values).toHaveBeenCalledWith(
      expect.objectContaining({ to: '2026-12-26' }),
    );
    vi.useRealTimers();
  });

  it('não guarda nada quando a meta fica igual ou nem veio', async () => {
    const { service, manager, insertGoal } = setup();

    await service.update(USER, HABIT, { weeklyGoal: 3, name: 'Treino' });
    await service.update(USER, HABIT, { color: 'pink' });
    await service.update(USER, HABIT, {});

    expect(insertGoal.execute).not.toHaveBeenCalled();
    expect(manager.update).toHaveBeenCalledTimes(2);
  });

  it('num hábito criado nesta semana, a meta nova é uma correção', async () => {
    const { service, manager, insertGoal } = setup();
    const today = '2026-12-31';
    const createdOn = (day: string) =>
      manager.findOne.mockResolvedValue(
        Object.assign({}, habit, { createdAt: new Date(`${day}T12:00:00Z`) }),
      );

    createdOn('2026-12-27');
    await service.update(USER, HABIT, { weeklyGoal: 5, today });
    expect(insertGoal.execute).not.toHaveBeenCalled();

    createdOn('2026-12-26');
    await service.update(USER, HABIT, { weeklyGoal: 5, today });
    expect(insertGoal.execute).toHaveBeenCalledOnce();
  });

  it('hábito de outra pessoa (ou inexistente) responde 404 em tudo', async () => {
    const { service, habits, checks, insert, manager } = setup();
    manager.findOne.mockResolvedValue(null);
    habits.update.mockResolvedValue({ affected: 0 });
    habits.delete.mockResolvedValue({ affected: 0 });
    habits.existsBy.mockResolvedValue(false);

    const notFound = new NotFoundException(HABIT_NOT_FOUND);
    await expect(
      service.update('outro', HABIT, { weeklyGoal: 4 }),
    ).rejects.toEqual(notFound);
    await expect(service.remove('outro', HABIT)).rejects.toEqual(notFound);
    await expect(service.archive('outro', HABIT)).rejects.toEqual(notFound);
    await expect(service.unarchive('outro', HABIT)).rejects.toEqual(notFound);
    await expect(service.check('outro', HABIT, '2026-12-26')).rejects.toEqual(
      notFound,
    );
    await expect(service.uncheck('outro', HABIT, '2026-12-26')).rejects.toEqual(
      notFound,
    );
    expect(insert.execute).not.toHaveBeenCalled();
    expect(checks.delete).not.toHaveBeenCalled();
  });

  it('marcar ignora o dia já marcado, em vez de falhar', async () => {
    const { service, insert } = setup();

    await service.check(USER, HABIT, '2026-12-26');

    expect(insert.values).toHaveBeenCalledWith({
      habitId: HABIT,
      date: '2026-12-26',
    });
    expect(insert.orIgnore).toHaveBeenCalled();
  });

  it('hábito excluído no meio da marcação vira 404', async () => {
    const { service, insert } = setup();
    insert.execute.mockRejectedValue(pgError('23503'));

    await expect(service.check(USER, HABIT, '2026-12-26')).rejects.toEqual(
      new NotFoundException(HABIT_NOT_FOUND),
    );
  });
});
