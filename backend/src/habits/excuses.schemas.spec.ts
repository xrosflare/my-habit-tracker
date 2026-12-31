import { excuseSchema, MAX_EXCUSE_DAYS } from './excuses.schemas.js';

const valid = {
  reason: 'O professor suspendeu os treinos',
  from: '2026-12-30',
  to: '2027-01-05',
};

/** Mensagens de erro de um corpo que deve ser recusado. */
function messages(change: object): string[] {
  const result = excuseSchema.safeParse({ ...valid, ...change });
  expect(result.success).toBe(false);
  return result.error!.issues.map((issue) => issue.message);
}

describe('excuseSchema', () => {
  it('aceita dias que ainda não chegaram e tira os espaços das pontas do motivo', () => {
    const body = { ...valid, reason: '  Faltou luz ', to: '2027-12-30' };

    expect(excuseSchema.parse(body)).toEqual({ ...body, reason: 'Faltou luz' });
  });

  it('aceita um dia só', () => {
    const oneDay = { ...valid, to: valid.from };

    expect(excuseSchema.parse(oneDay)).toEqual(oneDay);
  });

  it('descarta campos que o corpo não pode escolher', () => {
    expect(excuseSchema.parse({ ...valid, id: '1', habitId: 'outro' })).toEqual(
      valid,
    );
  });

  it.each([undefined, '', '   '])('recusa o motivo vazio (%j)', (reason) => {
    expect(messages({ reason })).toEqual(['Diga o que aconteceu']);
  });

  it('aceita 140 caracteres no motivo e recusa 141', () => {
    const reason = 'a'.repeat(140);

    expect(excuseSchema.parse({ ...valid, reason }).reason).toBe(reason);
    expect(messages({ reason: `${reason}a` })).toEqual([
      'O motivo deve ter no máximo 140 caracteres',
    ]);
  });

  it.each([undefined, '', '30/12/2026', '2026-02-30'])(
    'recusa a data %j',
    (from) => {
      expect(messages({ from })).toEqual(['Informe a data como AAAA-MM-DD']);
    },
  );

  it('recusa o último dia antes do primeiro', () => {
    expect(messages({ to: '2026-12-29' })).toEqual([
      'O último dia não pode ser antes do primeiro',
    ]);
  });

  it('aceita um ano inteiro e recusa um dia a mais', () => {
    const year = { from: '2026-01-01', to: '2027-01-01' };

    expect(excuseSchema.safeParse({ ...valid, ...year }).success).toBe(true);
    expect(messages({ ...year, to: '2027-01-02' })).toEqual([
      `Uma justificativa vale por no máximo ${MAX_EXCUSE_DAYS} dias`,
    ]);
  });
});
