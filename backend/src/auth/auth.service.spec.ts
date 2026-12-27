import {
  BadGatewayException,
  BadRequestException,
  ForbiddenException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type {
  OidcService,
  SessionRecord,
  SignInService,
} from '@nestjs/authentication';
import type { ConfigService } from '@nestjs/config';
import type { CentralClient } from '../central/central.client.js';
import type { Env } from '../config/env.js';
import { AuthService } from './auth.service.js';
import type { CentralSessions } from './central-sessions.js';

const session = { id: 'sessao' } as SessionRecord;

function setup() {
  const oidc = { start: vi.fn(), finish: vi.fn() };
  const signIn = { signOut: vi.fn() };
  const sessions = { idTokenOf: vi.fn(), end: vi.fn() };
  const central = { signOutUrl: vi.fn(), readLogoutToken: vi.fn() };
  const service = new AuthService(
    oidc as unknown as OidcService,
    signIn as unknown as SignInService,
    sessions as unknown as CentralSessions,
    central as unknown as CentralClient,
    { get: () => 'http://localhost:8090' } as unknown as ConfigService<
      Env,
      true
    >,
  );
  return { service, oidc, signIn, sessions, central };
}

describe('AuthService', () => {
  it.each([
    [new BadGatewayException(), 'central'],
    [new BadRequestException(), 'expirou'],
    [new UnauthorizedException(), 'recusado'],
    [new ForbiddenException(), 'recusado'],
  ])(
    'login que falha com %s leva à tela que explica (%s)',
    async (error, reason) => {
      const { service, oidc } = setup();
      oidc.start.mockRejectedValue(error);
      oidc.finish.mockRejectedValue(error);

      const problem = { url: `/nao-entrou?motivo=${reason}` };
      await expect(service.startLogin('/ano')).resolves.toEqual(problem);
      await expect(service.finishLogin({})).resolves.toEqual(problem);
    },
  );

  it('um defeito nosso não vira "problema no login"', async () => {
    const { service, oidc } = setup();
    oidc.finish.mockRejectedValue(new Error('banco fora do ar'));

    await expect(service.finishLogin({})).rejects.toThrow('banco fora do ar');
  });

  it('sair encerra a sessão e leva à saída da Central, com volta para /saiu', async () => {
    const { service, signIn, sessions, central } = setup();
    sessions.idTokenOf.mockResolvedValue('id.do.login');
    central.signOutUrl.mockResolvedValue('http://localhost:8080/sair');

    await expect(service.logout(session)).resolves.toEqual({
      redirectTo: 'http://localhost:8080/sair',
    });

    expect(central.signOutUrl).toHaveBeenCalledWith(
      'id.do.login',
      'http://localhost:8090/saiu',
    );
    expect(signIn.signOut).toHaveBeenCalledOnce();
  });

  it('com a Central fora do ar, não finge que saiu: a sessão continua', async () => {
    const { service, signIn, sessions, central } = setup();
    sessions.idTokenOf.mockResolvedValue('id.do.login');
    central.signOutUrl.mockRejectedValue(new ServiceUnavailableException());

    await expect(service.logout(session)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(signIn.signOut).not.toHaveBeenCalled();
  });

  it('sem sessão, não há o que encerrar na Central', async () => {
    const { service, signIn, central } = setup();

    await expect(service.logout(null)).resolves.toEqual({
      redirectTo: '/saiu',
    });
    expect(central.signOutUrl).not.toHaveBeenCalled();
    // Apaga também o cookie que sobrou de uma sessão vencida.
    expect(signIn.signOut).toHaveBeenCalledOnce();
  });

  it('aviso de saída inválido é 400 e não encerra nada', async () => {
    const { service, sessions, central } = setup();
    central.readLogoutToken.mockResolvedValue(null);

    await expect(service.backchannelLogout('x')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(sessions.end).not.toHaveBeenCalled();
  });
});
