import { LOOPBACK_HOSTS } from '../config/env.js';

/**
 * `fetch` das chamadas à Central. Injetado por este nome para os testes trocarem
 * a Central por uma de mentira.
 */
export const CENTRAL_FETCH = Symbol('CENTRAL_FETCH');

/**
 * Dentro de um container, `localhost` é ele próprio, e não o computador onde a
 * Central está. O `gateway` (LOCALHOST_GATEWAY) é o nome que leva ao computador.
 * Só o endereço da conexão muda: o `iss` conferido nos tokens continua sendo a
 * URL que o navegador usa.
 */
export function centralFetch(
  gateway?: string,
  send: typeof fetch = fetch,
): typeof fetch {
  return (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (gateway && LOOPBACK_HOSTS.has(url.hostname)) url.hostname = gateway;
    return send(url, init);
  };
}
