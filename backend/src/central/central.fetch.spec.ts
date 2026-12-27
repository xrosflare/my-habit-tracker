import { centralFetch } from './central.fetch.js';

function call(address: string, gateway?: string): URL {
  const send = vi.fn().mockResolvedValue(new Response());
  void centralFetch(gateway, send)(address, { method: 'POST' });
  const [url, init] = send.mock.calls[0] as [URL, RequestInit];
  expect(init.method).toBe('POST');
  return url;
}

describe('centralFetch', () => {
  it('num container, leva o localhost ao computador, sem mudar porta nem caminho', () => {
    expect(
      call('http://localhost:8080/oidc/token?a=1', 'host.docker.internal').href,
    ).toBe('http://host.docker.internal:8080/oidc/token?a=1');
  });

  it('fora do Docker, chama o próprio localhost', () => {
    expect(call('http://localhost:8080/oidc/token').href).toBe(
      'http://localhost:8080/oidc/token',
    );
  });

  it('não mexe num endereço público', () => {
    expect(
      call('https://central.exemplo.com/oidc/token', 'host.docker.internal')
        .href,
    ).toBe('https://central.exemplo.com/oidc/token');
  });
});
