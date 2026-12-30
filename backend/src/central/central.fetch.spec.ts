import { centralFetch } from './central.fetch.js';

function call(address: string, gateway?: string): URL {
  const send = vi.fn().mockResolvedValue(new Response());
  void centralFetch(gateway, undefined, send)(address, { method: 'POST' });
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

  it('no IP da rede local, chama o próprio IP e confia no certificado dele antes', () => {
    const steps: string[] = [];
    const send = vi.fn(async (address: URL) => {
      steps.push(address.href);
      return new Response();
    });
    const fetch = centralFetch(
      'host.docker.internal',
      () => steps.push('confia'),
      send as never,
    );

    void fetch('https://192.168.0.10:8443/oidc/token');

    expect(steps).toEqual(['confia', 'https://192.168.0.10:8443/oidc/token']);
  });

  it('para os outros endereços, não mexe no que o Node confia', () => {
    const trust = vi.fn();
    const send = vi.fn().mockResolvedValue(new Response());
    const fetch = centralFetch(undefined, trust, send);

    void fetch('http://localhost:8080/oidc/token');
    void fetch('https://central.exemplo.com/oidc/token');

    expect(trust).not.toHaveBeenCalled();
  });

  it('não mexe num endereço público', () => {
    expect(
      call('https://central.exemplo.com/oidc/token', 'host.docker.internal')
        .href,
    ).toBe('https://central.exemplo.com/oidc/token');
  });
});
