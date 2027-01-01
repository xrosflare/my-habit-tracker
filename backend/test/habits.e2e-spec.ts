/**
 * Hábitos e marcas contra o PostgreSQL do .env. Requer o banco rodando
 * (`npm run db:up` na raiz). Cria pessoas próprias e as apaga no fim, com os
 * hábitos delas: os de quem desenvolve ficam como estavam.
 */
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { DataSource } from 'typeorm';
import type {
  HabitCheckResponse,
  HabitHistoryResponse,
  HabitResponse,
} from '../src/habits/habit.response.js';
import {
  createApp,
  newPerson,
  removePeople,
  signInAs,
  type Session,
} from './app.js';

const suffix = Date.now().toString(36);

describe('Hábitos (e2e)', () => {
  let app: NestExpressApplication;
  let ana: Session;
  let bruno: Session;

  /** Requisição já com o cookie da sessão. */
  const as = (
    session: Session,
    method: 'get' | 'post' | 'patch' | 'put' | 'delete',
    path: string,
  ) =>
    request(app.getHttpServer())
      [method](`/api/habits${path}`)
      .set('Cookie', session.cookie);

  const createHabit = async (
    session: Session,
    name: string,
  ): Promise<HabitResponse> => {
    const response = await as(session, 'post', '')
      .send({
        name: `${name} ${suffix}`,
        weeklyGoal: 3,
        color: 'blue',
        icon: 'dumbbell',
      })
      .expect(201);
    return response.body as HabitResponse;
  };

  const checksOf = async (session: Session, habitId: string) => {
    const response = await as(
      session,
      'get',
      '/checks?from=2026-01-01&to=2026-01-31',
    ).expect(200);
    return (response.body as HabitCheckResponse[])
      .filter((check) => check.habitId === habitId)
      .map((check) => check.date);
  };

  beforeAll(async () => {
    const started = await createApp();
    app = started.app;
    ana = await signInAs(app, started.central, newPerson('Ana'));
    bruno = await signInAs(app, started.central, newPerson('Bruno'));
  });

  afterAll(async () => {
    await removePeople(app, ana.person, bruno.person);
    await app.close();
  });

  it('cria, lista, edita e exclui', async () => {
    const habit = await createHabit(ana, 'e2e ciclo');
    expect(habit).toEqual({
      id: habit.id,
      name: `e2e ciclo ${suffix}`,
      weeklyGoal: 3,
      pastGoals: [],
      color: 'blue',
      icon: 'dumbbell',
      archivedAt: null,
    });

    const edited = await as(ana, 'patch', `/${habit.id}`)
      .send({ weeklyGoal: 5, color: 'pink' })
      .expect(200);
    expect(edited.body).toEqual({ ...habit, weeklyGoal: 5, color: 'pink' });

    const plain = await as(ana, 'patch', `/${habit.id}`)
      .send({ icon: null })
      .expect(200);
    expect(plain.body).toEqual({ ...habit, ...edited.body, icon: null });

    const list = await as(ana, 'get', '').expect(200);
    expect(list.body).toContainEqual(plain.body);

    await as(ana, 'delete', `/${habit.id}`).expect(204);
    await as(ana, 'patch', `/${habit.id}`).send({ weeklyGoal: 1 }).expect(404);
  });

  it('recusa corpo inválido (400) e nome repetido (409)', async () => {
    const habit = await createHabit(ana, 'e2e nome');

    const invalid = await as(ana, 'post', '')
      .send({ name: ' ', weeklyGoal: 8, color: 'green', icon: 'foguete' })
      .expect(400);
    const text = JSON.stringify(invalid.body);
    expect(text).toContain('Informe o nome do hábito');
    expect(text).toContain('A meta deve ser de 1 a 7 vezes por semana');
    expect(text).toContain('Escolha uma das cores da lista');
    expect(text).toContain('Escolha uma das imagens da lista');

    const repeated = await as(ana, 'post', '')
      .send({ name: habit.name, weeklyGoal: 1, color: 'teal' })
      .expect(409);
    expect((repeated.body as { message: string }).message).toBe(
      'Você já tem um hábito com esse nome',
    );
  });

  it('a meta nova vale desta semana em diante; as de antes ficam guardadas', async () => {
    const { id } = await createHabit(ana, 'e2e metas');
    const DAY = 86_400_000;
    const day = (time: number) => new Date(time).toISOString().slice(0, 10);
    const setGoal = async (weeklyGoal: number) => {
      const response = await as(ana, 'patch', `/${id}`)
        .send({ weeklyGoal, today: day(Date.now()) })
        .expect(200);
      return response.body as HabitResponse;
    };
    // Criado hoje: ainda é a mesma semana, e a mudança só corrige.
    expect(await setGoal(4)).toMatchObject({ weeklyGoal: 4, pastGoals: [] });

    await app
      .get(DataSource)
      .query('UPDATE habits SET created_at = $1 WHERE id = $2', [
        new Date(Date.now() - 30 * DAY),
        id,
      ]);
    const to = day(Date.now() - (new Date().getUTCDay() + 1) * DAY);
    const pastGoals = [{ to, weeklyGoal: 4 }];
    expect(await setGoal(5)).toMatchObject({ weeklyGoal: 5, pastGoals });
    // De novo na mesma semana: a do meio não chegou a valer.
    const edited = await setGoal(2);
    expect(edited).toMatchObject({ weeklyGoal: 2, pastGoals });

    const list = await as(ana, 'get', '').expect(200);
    expect(list.body).toContainEqual(edited);
    const history = await as(ana, 'get', '/history').expect(200);
    expect(
      (history.body as HabitHistoryResponse[]).find((item) => item.id === id),
    ).toMatchObject({ pastGoals });

    await as(ana, 'patch', `/${id}`)
      .send({ weeklyGoal: 1, today: '2020-01-01' })
      .expect(400);
    await as(ana, 'delete', `/${id}`).expect(204);
  });

  it('arquiva e reativa sem perder as marcas; repetir não muda nada', async () => {
    const { id, name } = await createHabit(ana, 'e2e arquivo');
    await as(ana, 'put', `/${id}/checks/2026-01-10`).expect(204);
    const find = async () => {
      const list = await as(ana, 'get', '').expect(200);
      return (list.body as HabitResponse[]).find((item) => item.id === id);
    };

    await as(ana, 'put', `/${id}/archive`).expect(204);
    const archived = await find();
    expect(Date.parse(archived!.archivedAt!)).not.toBeNaN();
    await as(ana, 'put', `/${id}/archive`).expect(204);
    expect(await find()).toEqual(archived);

    // O nome continua sendo dele, e a mensagem diz onde ele está.
    const repeated = await as(ana, 'post', '')
      .send({ name, weeklyGoal: 1, color: 'teal' })
      .expect(409);
    expect((repeated.body as { message: string }).message).toContain(
      'hábito arquivado com esse nome',
    );

    await as(ana, 'delete', `/${id}/archive`).expect(204);
    await as(ana, 'delete', `/${id}/archive`).expect(204);
    expect(await find()).toMatchObject({ archivedAt: null });
    expect(await checksOf(ana, id)).toEqual(['2026-01-10']);
  });

  it('arquivar e reativar pedem sessão, um id válido e o dono', async () => {
    const { id } = await createHabit(ana, 'e2e arquivo alheio');

    for (const method of ['put', 'delete'] as const) {
      await request(app.getHttpServer())
        [method](`/api/habits/${id}/archive`)
        .expect(401);
      await as(ana, method, '/nao-e-um-id/archive').expect(400);
      await as(bruno, method, `/${id}/archive`).expect(404);
    }
  });

  it('marca e desmarca o dia; repetir não duplica nem falha', async () => {
    const { id } = await createHabit(ana, 'e2e marcas');

    await as(ana, 'put', `/${id}/checks/2026-01-10`).expect(204);
    await as(ana, 'put', `/${id}/checks/2026-01-10`).expect(204);
    await as(ana, 'put', `/${id}/checks/2026-01-31`).expect(204);
    await as(ana, 'put', `/${id}/checks/2026-02-01`).expect(204);
    expect(await checksOf(ana, id)).toEqual(['2026-01-10', '2026-01-31']);

    await as(ana, 'delete', `/${id}/checks/2026-01-10`).expect(204);
    await as(ana, 'delete', `/${id}/checks/2026-01-10`).expect(204);
    expect(await checksOf(ana, id)).toEqual(['2026-01-31']);
  });

  it('a história conta os dias por mês, de todos os anos, só do dono', async () => {
    const historyOf = async (session: Session, id: string) => {
      const response = await as(session, 'get', '/history').expect(200);
      return (response.body as HabitHistoryResponse[]).find(
        (item) => item.id === id,
      );
    };
    const habit = await createHabit(ana, 'e2e história');
    expect(await historyOf(ana, habit.id)).toMatchObject({ months: [] });

    // Virada do ano e do mês: cada dia conta no mês dele.
    for (const day of ['2025-12-31', '2026-01-01', '2026-01-31']) {
      await as(ana, 'put', `/${habit.id}/checks/${day}`).expect(204);
    }

    const history = await historyOf(ana, habit.id);
    expect(history).toMatchObject({
      ...habit,
      months: [
        { month: '2025-12', count: 1 },
        { month: '2026-01', count: 2 },
      ],
    });
    expect(Date.parse(history!.createdAt)).not.toBeNaN();
    expect(await historyOf(bruno, habit.id)).toBeUndefined();
    await request(app.getHttpServer()).get('/api/habits/history').expect(401);
  });

  it('recusa dia futuro, data inválida e intervalo grande demais', async () => {
    const { id } = await createHabit(ana, 'e2e datas');

    const future = await as(ana, 'put', `/${id}/checks/2999-01-01`).expect(400);
    expect(JSON.stringify(future.body)).toContain(
      'Não dá para marcar um dia que ainda não chegou',
    );
    await as(ana, 'put', `/${id}/checks/2026-02-30`).expect(400);
    await as(ana, 'get', '/checks?from=2026-01-01&to=2026-12-31').expect(400);
    await as(ana, 'get', '/checks').expect(400);
  });

  it('ninguém vê nem mexe no hábito de outra pessoa', async () => {
    const habit = await createHabit(ana, 'e2e privado');
    await as(ana, 'put', `/${habit.id}/checks/2026-01-10`).expect(204);

    const list = await as(bruno, 'get', '').expect(200);
    expect((list.body as HabitResponse[]).map((item) => item.id)).not.toContain(
      habit.id,
    );
    expect(await checksOf(bruno, habit.id)).toEqual([]);

    const day = `/${habit.id}/checks/2026-01-10`;
    await as(bruno, 'patch', `/${habit.id}`).send({ name: 'x' }).expect(404);
    await as(bruno, 'put', day).expect(404);
    await as(bruno, 'delete', day).expect(404);
    await as(bruno, 'delete', `/${habit.id}`).expect(404);
    expect(await checksOf(ana, habit.id)).toEqual(['2026-01-10']);
  });

  it('duas pessoas podem ter hábitos com o mesmo nome', async () => {
    const mine = await createHabit(ana, 'e2e igual');
    const theirs = await createHabit(bruno, 'e2e igual');

    expect(theirs.name).toBe(mine.name);
    expect(theirs.id).not.toBe(mine.id);
  });
});
