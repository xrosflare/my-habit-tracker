import type {
  AuthenticationRegistry,
  OidcProfile,
} from '@nestjs/authentication';
import type { UsersService } from '../users/users.service.js';
import { CentralAccounts } from './central-accounts.js';
import { centralLogin } from './central-login.js';

const sub = '7f1d2c3b-4a5e-4f60-8172-93a4b5c6d7e8';
const tokens = {
  accessToken: 'a',
  idToken: 'id.do.login',
  refreshToken: 'renova',
};

/** Resolve a conta como no retorno do login; devolve também o que ficou anotado. */
async function resolve(claims: Record<string, unknown>, given = tokens) {
  const users = { saveFromCentral: vi.fn() };
  const accounts = new CentralAccounts(
    users as unknown as UsersService,
    { registerHandler: vi.fn() } as unknown as AuthenticationRegistry,
  );
  return centralLogin.capture(async () => {
    const user = await accounts.resolveUser({ claims } as OidcProfile, given);
    return { user, users, login: centralLogin.get() };
  });
}

describe('CentralAccounts', () => {
  it('guarda a pessoa pelo id da Central e o login que sustenta a sessão', async () => {
    const { user, users, login } = await resolve({
      sub,
      sid: 'sessao-da-central',
      name: 'Ana Souza',
      preferred_username: 'ana',
    });

    expect(user).toEqual({ id: sub });
    expect(users.saveFromCentral).toHaveBeenCalledWith({
      id: sub,
      name: 'Ana Souza',
      username: 'ana',
    });
    expect(login).toEqual({
      sid: 'sessao-da-central',
      idToken: 'id.do.login',
      refreshToken: 'renova',
    });
  });

  it('aceita quem não tem nome de usuário na Central', async () => {
    const { users } = await resolve({ sub, sid: 's', name: 'Ana' });
    expect(users.saveFromCentral).toHaveBeenCalledWith({
      id: sub,
      name: 'Ana',
      username: null,
    });
  });

  it.each([
    ['sem sid', { sub, name: 'Ana' }, tokens],
    [
      'com um id que não é da Central',
      { sub: '42', sid: 's', name: 'A' },
      tokens,
    ],
    [
      'sem refresh token',
      { sub, sid: 's', name: 'Ana' },
      { ...tokens, refreshToken: '' },
    ],
  ])('recusa um login %s', async (_name, claims, given) => {
    const { user, users, login } = await resolve(claims, given);

    expect(user).toBeNull();
    expect(users.saveFromCentral).not.toHaveBeenCalled();
    expect(login).toBeUndefined();
  });
});
