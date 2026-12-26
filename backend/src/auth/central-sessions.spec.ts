import { ServiceUnavailableException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import type { CentralClient } from '../central/central.client.js';
import { CentralSessions, REVALIDATE_AFTER_MS } from './central-sessions.js';
import type { SessionEntity } from './session.entity.js';

/** Uma sessão conferida há `age` milissegundos. */
function setup(age: number | null) {
  const repo = {
    findOne: vi.fn().mockResolvedValue({
      id: 'sessao',
      refreshToken: 'renova',
      checkedAt: age === null ? null : new Date(Date.now() - age),
    }),
    update: vi.fn().mockResolvedValue({ affected: 1 }),
    delete: vi.fn(),
  };
  const central = { renew: vi.fn().mockResolvedValue({ idToken: 'novo' }) };
  const sessions = new CentralSessions(
    repo as unknown as Repository<SessionEntity>,
    central as unknown as CentralClient,
  );
  return { sessions, repo, central };
}

describe('CentralSessions', () => {
  it('conferida há pouco, vale sem perguntar', async () => {
    const { sessions, central } = setup(REVALIDATE_AFTER_MS - 1_000);

    await expect(sessions.isStillValid('sessao')).resolves.toBe(true);
    expect(central.renew).not.toHaveBeenCalled();
  });

  it('passado o prazo, pergunta e guarda a hora e o ID token novos', async () => {
    const { sessions, repo, central } = setup(REVALIDATE_AFTER_MS);

    await expect(sessions.isStillValid('sessao')).resolves.toBe(true);
    expect(central.renew).toHaveBeenCalledWith('renova');
    expect(repo.update).toHaveBeenCalledWith(
      { id: 'sessao' },
      { checkedAt: expect.any(Date) as Date, idToken: 'novo' },
    );
  });

  it('chamadas ao mesmo tempo perguntam uma vez só', async () => {
    const { sessions, central } = setup(REVALIDATE_AFTER_MS);

    await Promise.all([1, 2, 3].map(() => sessions.isStillValid('sessao')));

    expect(central.renew).toHaveBeenCalledOnce();
  });

  it('recusada pela Central, não vale', async () => {
    const { sessions, repo, central } = setup(REVALIDATE_AFTER_MS);
    central.renew.mockResolvedValue(null);

    await expect(sessions.isStillValid('sessao')).resolves.toBe(false);
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('Central fora do ar: repassa o 503 e tenta de novo na próxima', async () => {
    const { sessions, central } = setup(REVALIDATE_AFTER_MS);
    central.renew.mockRejectedValueOnce(new ServiceUnavailableException());

    await expect(sessions.isStillValid('sessao')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    await expect(sessions.isStillValid('sessao')).resolves.toBe(true);
  });

  it('encerrada enquanto renovava, não volta', async () => {
    const { sessions, repo } = setup(REVALIDATE_AFTER_MS);
    repo.update.mockResolvedValue({ affected: 0 });

    await expect(sessions.isStillValid('sessao')).resolves.toBe(false);
  });

  it('sessão sem login da Central não vale', async () => {
    const { sessions } = setup(null);
    await expect(sessions.isStillValid('sessao')).resolves.toBe(false);
  });

  it('o aviso com sid encerra só aquele login; sem sid, todos os da pessoa', async () => {
    const { sessions, repo } = setup(0);

    await sessions.end({ sid: 'login', sub: 'ana' });
    await sessions.end({ sub: 'ana' });

    expect(repo.delete.mock.calls).toEqual([
      [{ centralSid: 'login' }],
      [{ userId: 'ana' }],
    ]);
  });
});
