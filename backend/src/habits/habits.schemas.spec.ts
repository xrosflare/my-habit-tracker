import {
  checkDateParam,
  checksQuerySchema,
  createHabitSchema,
  updateHabitSchema,
} from './habits.schemas.js';

/** Mensagens de erro de uma validação que deve falhar. */
function messages(result: {
  success: boolean;
  error?: { issues: { message: string }[] };
}): string[] {
  expect(result.success).toBe(false);
  return result.error!.issues.map((issue) => issue.message);
}

const valid = { name: 'Academia', weeklyGoal: 3, color: 'blue' };

describe('createHabitSchema', () => {
  it('aceita um hábito válido e tira os espaços das pontas do nome', () => {
    expect(createHabitSchema.parse({ ...valid, name: '  Academia ' })).toEqual(
      valid,
    );
  });

  it('descarta campos que o corpo não pode escolher', () => {
    const parsed = createHabitSchema.parse({
      ...valid,
      userId: 'outro',
      id: 1,
    });

    expect(parsed).toEqual(valid);
  });

  it.each([undefined, '', '   '])('recusa o nome vazio (%j)', (name) => {
    expect(messages(createHabitSchema.safeParse({ ...valid, name }))).toEqual([
      'Informe o nome do hábito',
    ]);
  });

  it('recusa nome com mais de 60 caracteres', () => {
    const name = 'a'.repeat(61);

    expect(messages(createHabitSchema.safeParse({ ...valid, name }))).toEqual([
      'O nome do hábito deve ter no máximo 60 caracteres',
    ]);
  });

  it.each([1, 7])('aceita a meta nos limites (%i)', (weeklyGoal) => {
    expect(createHabitSchema.parse({ ...valid, weeklyGoal }).weeklyGoal).toBe(
      weeklyGoal,
    );
  });

  it.each([0, 8, 2.5, '3', null, undefined])(
    'recusa a meta %j',
    (weeklyGoal) => {
      expect(
        messages(createHabitSchema.safeParse({ ...valid, weeklyGoal })),
      ).toEqual(['A meta deve ser de 1 a 7 vezes por semana']);
    },
  );

  it.each(['green', 'red', '#ff0000', undefined])(
    'recusa a cor %j, fora da lista',
    (color) => {
      expect(
        messages(createHabitSchema.safeParse({ ...valid, color })),
      ).toEqual(['Escolha uma das cores da lista']);
    },
  );
});

describe('a imagem do hábito', () => {
  it.each(['guitar', null, undefined])('aceita %j', (icon) => {
    expect(createHabitSchema.parse({ ...valid, icon }).icon).toBe(icon);
  });

  it.each(['foguete', '', 1])('recusa %j, fora da lista', (icon) => {
    expect(messages(createHabitSchema.safeParse({ ...valid, icon }))).toEqual([
      'Escolha uma das imagens da lista',
    ]);
  });
});

describe('updateHabitSchema', () => {
  it('aceita só parte dos campos, com as mesmas regras', () => {
    expect(updateHabitSchema.parse({ weeklyGoal: 5 })).toEqual({
      weeklyGoal: 5,
    });
    expect(updateHabitSchema.safeParse({ weeklyGoal: 9 }).success).toBe(false);
  });
});

describe('o hoje da pessoa, ao editar', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-12-26T15:00:00Z') });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('aceita o dia que já é hoje em algum lugar, e a falta dele', () => {
    for (const today of ['2026-12-25', '2026-12-26', '2026-12-27', undefined]) {
      expect(updateHabitSchema.parse({ today }).today).toBe(today);
    }
  });

  it.each(['2026-12-24', '2026-12-28'])('recusa %s', (today) => {
    expect(messages(updateHabitSchema.safeParse({ today }))).toEqual([
      'A data deste aparelho não confere com a do servidor. Acerte o relógio e tente de novo',
    ]);
  });

  it('recusa o que não é uma data', () => {
    expect(messages(updateHabitSchema.safeParse({ today: 'hoje' }))).toEqual([
      'Informe a data como AAAA-MM-DD',
    ]);
  });

  it('ao criar, não existe: o campo é descartado', () => {
    expect(createHabitSchema.parse({ ...valid, today: '2026-12-26' })).toEqual(
      valid,
    );
  });
});

describe('checkDateParam', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-12-26T15:00:00Z') });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('aceita hoje, dias passados e o dia seguinte em UTC', () => {
    // 27/12 já chegou para quem está a leste de UTC.
    for (const date of ['2026-12-26', '2025-02-28', '2026-12-27']) {
      expect(checkDateParam.parse(date)).toBe(date);
    }
  });

  it('recusa um dia que ainda não chegou em lugar nenhum', () => {
    expect(messages(checkDateParam.safeParse('2026-12-28'))).toEqual([
      'Não dá para marcar um dia que ainda não chegou',
    ]);
  });

  it.each(['26/12/2026', '2026-02-30', '2026-12-26T00:00:00Z', 'hoje'])(
    'recusa "%s", que não é uma data do calendário',
    (date) => {
      expect(messages(checkDateParam.safeParse(date))).toContain(
        'Informe a data como AAAA-MM-DD',
      );
    },
  );
});

describe('checksQuerySchema', () => {
  it('aceita um dia só e o intervalo máximo de 62 dias', () => {
    expect(
      checksQuerySchema.safeParse({ from: '2026-12-01', to: '2026-12-01' })
        .success,
    ).toBe(true);
    expect(
      checksQuerySchema.safeParse({ from: '2026-01-01', to: '2026-03-03' })
        .success,
    ).toBe(true);
  });

  it('recusa intervalo maior que 62 dias', () => {
    expect(
      messages(
        checksQuerySchema.safeParse({ from: '2026-01-01', to: '2026-03-04' }),
      ),
    ).toEqual(['Consulte no máximo 62 dias por vez']);
  });

  it('com a data errada, diz só isso, sem comparar as duas', () => {
    expect(
      messages(
        checksQuerySchema.safeParse({ from: 'ontem', to: '2026-12-01' }),
      ),
    ).toEqual(['Informe a data como AAAA-MM-DD']);
  });

  it('recusa intervalo invertido', () => {
    expect(
      messages(
        checksQuerySchema.safeParse({ from: '2026-12-02', to: '2026-12-01' }),
      ),
    ).toEqual(['A data final deve ser igual ou posterior à inicial']);
  });
});
