import { AsyncLocalStorage } from 'node:async_hooks';

/** O que a sessão daqui guarda do login feito na Central. */
export interface CentralLogin {
  /** Sessão da Central (`sid`): o aviso de saída vem com ela. */
  sid: string;
  /** Prova, na saída, de quem é o login que vai ser encerrado. */
  idToken: string;
  /** Usado a cada 5 minutos para perguntar se o login ainda vale. */
  refreshToken: string;
}

const current = new AsyncLocalStorage<{ login?: CentralLogin }>();

/**
 * O pacote de autenticação cria a sessão sozinho, sem um lugar para os dados da
 * Central. Eles vão por fora, no contexto da requisição: quem os recebe
 * (`CentralAccounts`) anota aqui, e quem grava a sessão (`TypeOrmSessionStore`)
 * os põe na mesma linha. Assim não existe sessão sem o login que a sustenta.
 */
export const centralLogin = {
  /** Envolve o retorno do login. */
  capture: <T>(work: () => Promise<T>): Promise<T> => current.run({}, work),
  set(login: CentralLogin): void {
    const slot = current.getStore();
    if (!slot) throw new Error('centralLogin.set fora do retorno do login');
    slot.login = login;
  },
  get: (): CentralLogin | undefined => current.getStore()?.login,
};
