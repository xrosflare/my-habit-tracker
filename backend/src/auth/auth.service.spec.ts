import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { SignInService } from '@nestjs/authentication';
import type { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import type { UsersService } from '../users/users.service.js';
import { AuthService, DEV_LOGIN_DISABLED } from './auth.service.js';

const ana = {
  id: 'id-ana',
  name: 'Ana Souza',
  username: 'ana',
  createdAt: new Date(),
};
const anaResponse = { id: 'id-ana', name: 'Ana Souza', username: 'ana' };

function setup(devLogin: boolean) {
  const users = {
    findDevUsers: vi.fn().mockResolvedValue([ana]),
    findDevUser: vi.fn().mockResolvedValue(ana),
  };
  const signIn = { signIn: vi.fn(), signOut: vi.fn() };
  const service = new AuthService(
    users as unknown as UsersService,
    signIn as unknown as SignInService,
    { get: () => devLogin } as unknown as ConfigService<Env, true>,
  );
  return { service, users, signIn };
}

describe('AuthService', () => {
  it('oferece os usuários de desenvolvimento e abre a sessão do escolhido', async () => {
    const { service, signIn } = setup(true);

    await expect(service.options()).resolves.toEqual({
      devUsers: [anaResponse],
    });
    await expect(service.devLogin(ana.id)).resolves.toEqual(anaResponse);
    expect(signIn.signIn).toHaveBeenCalledWith(ana.id, { method: 'dev' });
  });

  it('com DEV_LOGIN_ENABLED=false, não lista ninguém nem abre sessão', async () => {
    const { service, users, signIn } = setup(false);

    await expect(service.options()).resolves.toEqual({ devUsers: [] });
    await expect(service.devLogin(ana.id)).rejects.toEqual(
      new ForbiddenException(DEV_LOGIN_DISABLED),
    );
    expect(users.findDevUsers).not.toHaveBeenCalled();
    expect(signIn.signIn).not.toHaveBeenCalled();
  });

  it('recusa quem não é usuário de desenvolvimento', async () => {
    const { service, users, signIn } = setup(true);
    users.findDevUser.mockResolvedValue(null);

    await expect(service.devLogin('outro')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(signIn.signIn).not.toHaveBeenCalled();
  });
});
