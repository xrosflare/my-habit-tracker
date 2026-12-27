import { defineConfig } from 'vitest/config';
import { CENTRAL_ENV } from './test/central.js';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    globalSetup: ['./test/global-setup.ts'],
    // Vence o .env: os testes entram por uma Central de mentira, nunca pela real.
    env: CENTRAL_ENV,
    // Um arquivo por vez: todos usam o mesmo banco, e entrar num deles apaga as
    // sessões vencidas que o contrato do store cria em outro.
    fileParallelism: false,
    // Subir a aplicação inclui conectar ao banco.
    hookTimeout: 30_000,
  },
});
