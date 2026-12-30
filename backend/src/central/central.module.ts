import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { localCaTrust } from '../config/local-ca.js';
import { CentralClient } from './central.client.js';
import { CENTRAL_FETCH, centralFetch } from './central.fetch.js';

/** Global: a configuração do login (AppModule) e a sessão falam com a Central. */
@Global()
@Module({
  providers: [
    {
      provide: CENTRAL_FETCH,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) =>
        centralFetch(
          config.get('LOCALHOST_GATEWAY', { infer: true }),
          localCaTrust(config.get('LAN_CA_FILE', { infer: true })),
        ),
    },
    CentralClient,
  ],
  exports: [CENTRAL_FETCH, CentralClient],
})
export class CentralModule {}
