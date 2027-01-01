/** Quem está na sessão, com os dados que vieram da Central (ou da lista do modo DEV). */
export interface User {
  id: string
  name: string
  username: string | null
  /** Usuário fictício: a API está com `APP_ENV=DEV`, sem a Central. */
  dev: boolean
}

/** As mesmas de HABIT_COLORS, no backend. O tom de cada uma está em index.css. */
export const HABIT_COLORS = ['blue', 'teal', 'purple', 'pink', 'brown', 'slate'] as const
export type HabitColor = (typeof HABIT_COLORS)[number]

/** As mesmas de HABIT_ICONS, no backend. O desenho de cada uma está em habits/habitIcons.ts. */
export const HABIT_ICONS = [
  'dumbbell',
  'run',
  'bike',
  'swim',
  'ball',
  'hike',
  'heart',
  'water',
  'fruit',
  'salad',
  'medicine',
  'sleep',
  'shower',
  'no-smoking',
  'meditation',
  'prayer',
  'book',
  'study',
  'languages',
  'writing',
  'work',
  'code',
  'guitar',
  'music',
  'painting',
  'camera',
  'games',
  'cooking',
  'home',
  'plant',
  'pet',
  'savings',
  'people',
] as const
export type HabitIcon = (typeof HABIT_ICONS)[number]

export interface HabitInput {
  name: string
  /** Em quantos dias da semana a pessoa pretende fazer (1 a 7). */
  weeklyGoal: number
  color: HabitColor
  /** `null`: sem imagem, o carimbo mostra a inicial do nome. */
  icon: HabitIcon | null
}

/** Uma meta que já valeu, até o sábado `to` (`AAAA-MM-DD`). */
export interface PastGoal {
  to: string
  weeklyGoal: number
}

export interface Habit extends HabitInput {
  id: string
  /** As metas de antes, da mais antiga à mais nova. `weeklyGoal` é a desta semana em diante. */
  pastGoals: PastGoal[]
  /** Quando a pessoa parou de acompanhar o hábito; `null` se ele está ativo. */
  archivedAt: string | null
}

/** O hábito com a data de criação e os dias feitos em cada mês, de todos os anos. */
export interface HabitHistory extends Habit {
  createdAt: string
  /** Só os meses (`AAAA-MM`) com alguma marca. */
  months: { month: string; count: number }[]
}

/** Por que o hábito não pôde ser feito, do primeiro ao último dia, com as pontas. */
export interface ExcuseInput {
  reason: string
  from: string
  to: string
}

/** O que entrou no lugar do hábito: uma atividade escrita ou outro hábito da pessoa. */
export interface SwapChoice {
  activity?: string
  otherHabitId?: string
}

/** A troca de um dia justificado. */
export interface HabitSwap {
  date: string
  /** O nome do que foi feito; de um hábito, o que ele tinha no dia. */
  activity: string
  /** `null` se não foi por um hábito da pessoa, ou se ele já foi excluído. */
  otherHabitId: string | null
}

/** Uma justificativa salva. As de um hábito nunca se cruzam: cada dia tem no máximo uma. */
export interface HabitExcuse extends ExcuseInput {
  id: string
  habitId: string
  /** No máximo uma por dia. */
  swaps: HabitSwap[]
}

/** Um dia (`AAAA-MM-DD`) em que o hábito foi feito. */
export interface HabitCheck {
  habitId: string
  date: string
}
