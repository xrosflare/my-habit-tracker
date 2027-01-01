import type { Habit, HabitExcuse, HabitIcon, HabitSwap } from '../api/types'

/*
 * O que costuma valer pelo hábito, conforme a imagem dele. Remédio, "não fumar" e
 * banho não têm sugestão: nada os substitui, e o app não deve dar a entender que sim.
 */
const SPORT = ['Academia', 'Corrida no parque', 'Caminhada', 'Pular corda', 'Bicicleta', 'Natação', 'Treino em casa']
const STUDY = ['Estudo para uma prova', 'Videoaula', 'Lista de exercícios', 'Leitura técnica', 'Revisão da matéria']
const LANGUAGE = ['Outro idioma', 'Filme sem legenda', 'Música com a letra', 'Podcast no idioma', 'Conversa com alguém']
const MAKING = ['Estudo para uma prova', 'Curso ou videoaula', 'Leitura técnica', 'Outro projeto', 'Planejamento']
const READING = ['Audiolivro', 'Artigo ou notícia', 'Quadrinhos', 'Leitura de estudo', 'Podcast']
const WRITING = ['Diário no celular', 'Áudio com as ideias', 'Carta ou mensagem longa', 'Revisão de um texto']
const MUSIC = ['Outro instrumento', 'Canto', 'Exercício de ritmo', 'Teoria musical', 'Tirar uma música de ouvido']
const ART = ['Desenho', 'Pintura', 'Fotografia', 'Artesanato', 'Edição de fotos ou vídeo']
const FOOD = ['Fruta', 'Salada', 'Legumes', 'Comida feita em casa', 'Suco natural']
const CALM = ['Meditação', 'Oração', 'Respiração guiada', 'Alongamento', 'Caminhada leve']
const CARE = ['Faxina leve', 'Arrumar um cômodo', 'Cuidar das plantas', 'Lavar a roupa']

const IDEAS: Partial<Record<HabitIcon, string[]>> = {
  dumbbell: SPORT,
  run: SPORT,
  bike: SPORT,
  swim: SPORT,
  ball: SPORT,
  hike: SPORT,
  heart: ['Caminhada', 'Alongamento', 'Refeição leve', 'Descanso'],
  water: ['Água de coco', 'Chá', 'Suco natural'],
  fruit: FOOD,
  salad: FOOD,
  cooking: FOOD,
  sleep: ['Cochilo', 'Descanso sem tela', 'Deitar mais cedo'],
  meditation: CALM,
  prayer: CALM,
  book: READING,
  study: STUDY,
  languages: LANGUAGE,
  writing: WRITING,
  work: MAKING,
  code: MAKING,
  guitar: MUSIC,
  music: MUSIC,
  painting: ART,
  camera: ART,
  games: ['Jogo de tabuleiro', 'Quebra-cabeça', 'Outro jogo', 'Esporte com amigos'],
  home: CARE,
  plant: CARE,
  pet: ['Brincadeira em casa', 'Passeio curto', 'Escovação'],
  savings: ['Cozinhar em casa', 'Cortar um gasto', 'Vender algo parado'],
  people: ['Ligação', 'Mensagem', 'Chamada de vídeo', 'Visita'],
}

/** Imagens do mesmo assunto: os hábitos delas aparecem primeiro como troca. */
const RELATED: HabitIcon[][] = [
  ['dumbbell', 'run', 'bike', 'swim', 'ball', 'hike'],
  ['book', 'study', 'languages', 'writing', 'work', 'code'],
  ['guitar', 'music', 'painting', 'camera'],
  ['fruit', 'salad', 'cooking', 'water'],
  ['heart', 'sleep', 'meditation', 'prayer'],
  ['home', 'plant', 'pet'],
]

const isRelated = (a: HabitIcon | null, b: HabitIcon | null) =>
  a !== null && b !== null && (a === b || RELATED.some((group) => group.includes(a) && group.includes(b)))

const plain = (text: string) => text.trim().toLocaleLowerCase('pt-BR')

export interface SwapOptions {
  /** Os outros hábitos da pessoa, com os do mesmo assunto na frente. */
  habits: Habit[]
  ideas: string[]
}

/** O que a janela oferece no lugar do hábito. Uma sugestão que já é hábito da pessoa não se repete. */
export function swapOptions(habit: Habit, habits: Habit[]): SwapOptions {
  const others = habits.filter((other) => other.id !== habit.id)
  const related = others.filter((other) => isRelated(habit.icon, other.icon))
  const names = new Set(habits.map(({ name }) => plain(name)))
  return {
    habits: [...related, ...others.filter((other) => !related.includes(other))],
    ideas: ((habit.icon && IDEAS[habit.icon]) ?? []).filter((idea) => !names.has(plain(idea))),
  }
}

/** O nome de agora do outro hábito ou, se ele foi excluído ou nunca foi um, o que ficou guardado. */
export const swapName = ({ activity, otherHabitId }: HabitSwap, habits: Habit[]) =>
  habits.find(({ id }) => id === otherHabitId)?.name ?? activity

export const swapOf = (excuse: HabitExcuse | null, day: string) =>
  excuse?.swaps.find(({ date }) => date === day) ?? null
