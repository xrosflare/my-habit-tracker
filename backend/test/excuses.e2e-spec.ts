/**
 * Justificativas contra o PostgreSQL do .env. Requer o banco rodando
 * (`npm run db:up` na raiz). Cria pessoas próprias e as apaga no fim, com os
 * hábitos e as justificativas delas.
 */
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { DataSource } from 'typeorm';
import type {
  HabitExcuseResponse,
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
const MISSING = '00000000-0000-4000-8000-000000000000';

/** O treino suspenso, da véspera do Ano-Novo a 5 de janeiro. */
const suspended = {
  reason: 'O professor suspendeu os treinos',
  from: '2026-12-30',
  to: '2027-01-05',
};

describe('Justificativas (e2e)', () => {
  let app: NestExpressApplication;
  let ana: Session;
  let bruno: Session;

  const as = (
    session: Session,
    method: 'get' | 'post' | 'put' | 'delete',
    path: string,
  ) =>
    request(app.getHttpServer())
      [method](`/api/habits${path}`)
      .set('Cookie', session.cookie);

  const createHabit = async (session: Session, name: string) => {
    const response = await as(session, 'post', '')
      .send({ name: `${name} ${suffix}`, weeklyGoal: 5, color: 'blue' })
      .expect(201);
    return (response.body as HabitResponse).id;
  };

  const excusesOf = async (session: Session, habitId: string) => {
    const response = await as(session, 'get', '/excuses').expect(200);
    return (response.body as HabitExcuseResponse[]).filter(
      (excuse) => excuse.habitId === habitId,
    );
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

  it('cria com dias que ainda não chegaram, lista, altera e exclui', async () => {
    const habitId = await createHabit(ana, 'e2e ciclo');

    const created = await as(ana, 'post', `/${habitId}/excuses`)
      .send(suspended)
      .expect(201);
    const { id } = created.body as HabitExcuseResponse;
    expect(created.body).toEqual({ id, habitId, ...suspended });
    expect(await excusesOf(ana, habitId)).toEqual([created.body]);

    const shorter = { ...suspended, reason: 'Voltou antes', to: '2027-01-02' };
    const updated = await as(ana, 'put', `/${habitId}/excuses/${id}`)
      .send(shorter)
      .expect(200);
    expect(updated.body).toEqual({ id, habitId, ...shorter });
    expect(await excusesOf(ana, habitId)).toEqual([updated.body]);

    await as(ana, 'delete', `/${habitId}/excuses/${id}`).expect(204);
    expect(await excusesOf(ana, habitId)).toEqual([]);
    await as(ana, 'delete', `/${habitId}/excuses/${id}`).expect(404);
    await as(ana, 'put', `/${habitId}/excuses/${id}`).send(shorter).expect(404);
  });

  it('justificar não marca o dia como feito', async () => {
    const habitId = await createHabit(ana, 'e2e sem marca');
    await as(ana, 'post', `/${habitId}/excuses`).send(suspended).expect(201);

    const checks = await as(
      ana,
      'get',
      '/checks?from=2026-12-27&to=2027-01-09',
    ).expect(200);
    expect(checks.body).not.toContainEqual(
      expect.objectContaining({ habitId }),
    );
  });

  it('recusa corpo inválido (400)', async () => {
    const habitId = await createHabit(ana, 'e2e corpo');
    const path = `/${habitId}/excuses`;

    const empty = await as(ana, 'post', path)
      .send({ ...suspended, reason: ' ' })
      .expect(400);
    expect(JSON.stringify(empty.body)).toContain('Diga o que aconteceu');

    const inverted = await as(ana, 'post', path)
      .send({ ...suspended, to: '2026-12-29' })
      .expect(400);
    expect(JSON.stringify(inverted.body)).toContain(
      'O último dia não pode ser antes do primeiro',
    );
    await as(ana, 'post', '/nao-e-id/excuses').send(suspended).expect(400);
  });

  it('recusa dias que já têm justificativa (409), menos os vizinhos e os de outro hábito', async () => {
    const habitId = await createHabit(ana, 'e2e cruzada');
    const otherHabit = await createHabit(ana, 'e2e vizinho');
    const path = `/${habitId}/excuses`;
    await as(ana, 'post', path).send(suspended).expect(201);

    // Só a ponta encosta: o dia 5 já está justificado.
    const overlap = await as(ana, 'post', path)
      .send({ reason: 'Chuva', from: '2027-01-05', to: '2027-01-06' })
      .expect(409);
    expect((overlap.body as { message: string }).message).toContain(
      'de 30/12/2026 a 05/01/2027',
    );

    const next = await as(ana, 'post', path)
      .send({ reason: 'Chuva', from: '2027-01-06', to: '2027-01-06' })
      .expect(201);
    await as(ana, 'post', `/${otherHabit}/excuses`).send(suspended).expect(201);

    const { id } = next.body as HabitExcuseResponse;
    await as(ana, 'put', `${path}/${id}`)
      .send({ reason: 'Chuva', from: '2027-01-04', to: '2027-01-06' })
      .expect(409);
  });

  it('dois pedidos iguais ao mesmo tempo criam uma só', async () => {
    const habitId = await createHabit(ana, 'e2e clique duplo');

    const answers = await Promise.all(
      Array.from({ length: 5 }, () =>
        as(ana, 'post', `/${habitId}/excuses`).send(suspended),
      ),
    );

    const statuses = answers.map(({ status }) => status);
    expect(statuses.filter((status) => status === 201)).toHaveLength(1);
    expect(statuses.filter((status) => status === 409)).toHaveLength(4);
    expect(await excusesOf(ana, habitId)).toHaveLength(1);
  });

  it('ninguém vê nem mexe na justificativa de outra pessoa', async () => {
    const habitId = await createHabit(ana, 'e2e privada');
    const theirs = await createHabit(bruno, 'e2e privada');
    const created = await as(ana, 'post', `/${habitId}/excuses`)
      .send(suspended)
      .expect(201);
    const { id } = created.body as HabitExcuseResponse;

    expect(await excusesOf(bruno, habitId)).toEqual([]);
    await as(bruno, 'post', `/${habitId}/excuses`).send(suspended).expect(404);
    // Pelo hábito da Ana e pelo próprio hábito: nenhum dos dois caminhos serve.
    for (const path of [
      `/${habitId}/excuses/${id}`,
      `/${theirs}/excuses/${id}`,
    ]) {
      await as(bruno, 'put', path).send(suspended).expect(404);
      await as(bruno, 'delete', path).expect(404);
    }
    expect(await excusesOf(ana, habitId)).toEqual([created.body]);
  });

  it('sem sessão responde 401', async () => {
    const server = app.getHttpServer();
    const path = `/api/habits/${MISSING}/excuses`;

    await request(server).get('/api/habits/excuses').expect(401);
    await request(server).post(path).send(suspended).expect(401);
    await request(server).put(`${path}/${MISSING}`).send(suspended).expect(401);
    await request(server).delete(`${path}/${MISSING}`).expect(401);
  });

  it('excluir o hábito leva junto as justificativas', async () => {
    const habitId = await createHabit(ana, 'e2e cascata');
    await as(ana, 'post', `/${habitId}/excuses`).send(suspended).expect(201);

    await as(ana, 'delete', `/${habitId}`).expect(204);

    const [{ left }] = await app
      .get(DataSource)
      .query<{ left: number }[]>(
        'SELECT count(*)::int AS "left" FROM habit_excuses WHERE habit_id = $1',
        [habitId],
      );
    expect(left).toBe(0);
  });
});
