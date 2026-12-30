import { isPrivateHost, LOOPBACK_HOSTS } from '../config/env.js';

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
 *
 * Com a Central no IP da rede local, a chamada vai para o próprio IP, em https, e
 * `trustLocalCa` faz o Node aceitar o certificado dela.
 */
export function centralFetch(
  gateway?: string,
  trustLocalCa: () => void = () => {},
  send: typeof fetch = fetch,
): typeof fetch {
  return (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (gateway && LOOPBACK_HOSTS.has(url.hostname)) url.hostname = gateway;
    if (isPrivateHost(url.hostname)) trustLocalCa();
    return send(url, init);
  };
}
