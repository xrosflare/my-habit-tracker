import type { HabitIcon } from '../api/types'
import { formatMonth, addMonths } from '../lib/calendar'
import { capitalize } from '../lib/text'
import type { MonthGoal, Tier } from './monthGoal'

/** A saudação de cada faixa, que o nome da pessoa completa: "Bom ritmo, Ana!". */
export const GREETINGS: Record<Tier, string> = {
  start: 'Vamos lá',
  steady: 'Bom ritmo',
  push: 'Agora é com tudo',
  close: 'Quase lá',
  done: 'Meta do mês batida',
}

/** A meta completa com a ajuda das justificativas: não foi batida, mas também não foi perdida. */
export const KEPT = {
  greeting: 'Meta do mês mantida',
  cheer: 'Os imprevistos não dependiam de você. O que dependia, você fez.',
}

/** Hoje está justificado: não é dia de cobrar nem de pedir pressa. */
export const PAUSED = {
  greeting: 'Pausa justificada',
  cheer: 'Hoje não dependia de você. A meta espera a sua volta.',
}

/** Hoje outra atividade ficou no lugar: vale um elogio, não uma cobrança. */
export const SWAPPED = {
  greeting: 'Boa troca',
  cheer: 'O plano mudou, e você deu um jeito. É assim que um hábito se mantém.',
}

type Cheers = Record<Tier, string>

/*
 * Uma frase por faixa, no assunto do hábito. Elas não falam de prazo nem de
 * quantidade, porque valem em qualquer dia do mês: isso fica com `closing`.
 */
const STRENGTH: Cheers = {
  start: 'Força se constrói repetição por repetição. A próxima já conta.',
  steady: 'Aquecimento feito: agora a carga começa a render.',
  push: 'A última série é a que mais conta. Respire, firme a pegada e vá.',
  close: 'É a repetição final da série: não largue o peso agora.',
  done: 'Treino do mês completo. O descanso é merecido.',
}
const ENDURANCE: Cheers = {
  start: 'Nenhum percurso começa pela chegada. Dê a largada.',
  steady: 'Você achou o seu ritmo. Agora é só mantê-lo.',
  push: 'Já dá para ver a chegada. É aqui que vale apertar.',
  close: 'Reta final: era para ela que você guardava o fôlego.',
  done: 'Linha de chegada cruzada. Aproveite a vista.',
}
const GAME: Cheers = {
  start: 'Toda partida começa no zero a zero. Entre no jogo.',
  steady: 'Você já está no jogo, e jogando bem.',
  push: 'Segundo tempo, placar a favor. Jogue para ganhar.',
  close: 'São os lances finais. Não tire o pé.',
  done: 'Vitória garantida. O que vier agora é prorrogação.',
}
const HEALTH: Cheers = {
  start: 'Cuidar de você cabe no dia de hoje. Comece por aí.',
  steady: 'O cuidado já está virando rotina.',
  push: 'Seu corpo já conta com você. Continue aparecendo.',
  close: 'Um pouco mais, e o mês inteiro foi bem cuidado.',
  done: 'Mês bem cuidado, do jeito que você merece.',
}
const FOOD: Cheers = {
  start: 'Toda boa refeição começa por uma escolha. Faça a próxima.',
  steady: 'O mês está pegando gosto. Continue.',
  push: 'Já dá para sentir o cheiro de pronto. Não desligue o fogo.',
  close: 'Está no ponto: só falta servir.',
  done: 'Mesa posta e prato cheio. Bom proveito!',
}
const REST: Cheers = {
  start: 'Dormir bem também se treina. Hoje, deite um pouco mais cedo.',
  steady: 'As noites boas estão somando, e o dia seguinte agradece.',
  push: 'Um mês bem dormido está tomando forma. Proteja o seu horário.',
  close: 'O mês está quase todo descansado. Apague a luz na hora certa.',
  done: 'Mês bem dormido. Acorde e aproveite.',
}
const CALM: Cheers = {
  start: 'Um minuto de silêncio já é um começo. Respire e volte.',
  steady: 'A pausa já tem lugar no seu dia.',
  push: 'A calma que você cultivou aparece agora. Siga com ela.',
  close: 'Mais um pouco de silêncio, e o mês se completa.',
  done: 'Mês em paz. Leve essa calma para o próximo.',
}
const SMOKE_FREE: Cheers = {
  start: 'Cada dia sem cigarro vale por si. O de hoje também.',
  steady: 'Você já mostrou que consegue. A vontade passa, a conquista fica.',
  push: 'O fôlego está do seu lado. Não devolva o que já ganhou.',
  close: 'Mais ar, menos fumaça: siga assim até o fim.',
  done: 'Mês de ar limpo. Respire fundo e comemore.',
}
const READING: Cheers = {
  start: 'Toda história começa por uma página. Abra a próxima.',
  steady: 'A história engatou. Agora dá vontade de saber o que vem.',
  push: 'Você chegou à parte que ninguém larga. Mais um capítulo!',
  close: 'São as últimas páginas. Não deixe o final para depois.',
  done: 'Mês lido de capa a capa. Qual é o próximo livro?',
}
const STUDY: Cheers = {
  start: 'Ninguém começa sabendo. Uma lição hoje já é mais que ontem.',
  steady: 'O que era difícil já está ficando familiar.',
  push: 'A matéria está entrando. É hora de buscar a nota máxima.',
  close: 'É a última revisão antes do dez.',
  done: 'Nota dez no mês. Pode fechar o caderno.',
}
const WRITING: Cheers = {
  start: 'A página em branco só assusta até a primeira linha. Escreva uma.',
  steady: 'As linhas já viraram parágrafos. Siga a mão.',
  push: 'O texto já tem corpo. Escreva até o ponto final.',
  close: 'Você está no último parágrafo. Termine a história.',
  done: 'Ponto final no mês. E que história!',
}
const MAKING: Cheers = {
  start: 'Projeto grande se faz em pedaços pequenos. Escolha o de hoje.',
  steady: 'Já tem coisa de pé. Continue montando.',
  push: 'O grosso está feito. Concentre-se e parta para a entrega.',
  close: 'São os últimos ajustes antes da entrega.',
  done: 'Entrega feita, meta cumprida. Mostre para alguém!',
}
const MUSIC: Cheers = {
  start: 'Toda música se faz nota por nota. Toque a próxima.',
  steady: 'O ritmo já pegou. Mantenha o compasso.',
  push: 'Chegou o refrão: aumente o volume e vá com tudo.',
  close: 'São os últimos compassos. Capriche no final.',
  done: 'Final aplaudido de pé. Bis no mês que vem?',
}
const ART: Cheers = {
  start: 'Toda imagem começa por um olhar. Treine o seu hoje.',
  steady: 'A imagem já está aparecendo. Continue olhando de perto.',
  push: 'As cores estão no lugar. Agora, dê vida ao resto.',
  close: 'São só os retoques finais.',
  done: 'Obra pronta. Esta merece moldura.',
}
const CARE: Cheers = {
  start: 'Quem cuida um pouco por dia não precisa correr depois.',
  steady: 'O cuidado já aparece para quem olha.',
  push: 'Está dando fruto. Não falte agora.',
  close: 'Só mais um pouco de carinho.',
  done: 'Tudo bem cuidado. Dá gosto de ver.',
}
const SAVINGS: Cheers = {
  start: 'Cofre cheio se faz moeda por moeda. Guarde a próxima.',
  steady: 'As moedas já fazem barulho no cofre.',
  push: 'O cofre está pesando. Mais um esforço, e ele enche.',
  close: 'Só cabem mais umas moedas.',
  done: 'Cofre cheio! O seu futuro agradece.',
}
const PEOPLE: Cheers = {
  start: 'Uma mensagem já aproxima. Quem você vai procurar hoje?',
  steady: 'Sua presença já está fazendo diferença.',
  push: 'Quem gosta de você já percebeu. Continue por perto.',
  close: 'O mês está quase completo de gente querida.',
  done: 'Mês cheio de gente querida. Isso não tem preço.',
}
/** Hábito sem imagem: não há como saber o assunto. */
const GENERAL: Cheers = {
  start: 'Todo hábito começa pequeno. O que vale é fazer a próxima vez.',
  steady: 'O hábito já está pegando. Continue no seu ritmo.',
  push: 'O mais difícil já ficou para trás. Vá com tudo.',
  close: 'A meta está logo ali.',
  done: 'Você disse que faria, e fez. Comemore!',
}

/** A imagem escolhida diz o assunto do hábito. */
const CHEERS: Record<HabitIcon, Cheers> = {
  dumbbell: STRENGTH,
  run: ENDURANCE,
  bike: ENDURANCE,
  swim: ENDURANCE,
  hike: ENDURANCE,
  ball: GAME,
  games: GAME,
  heart: HEALTH,
  water: HEALTH,
  medicine: HEALTH,
  shower: HEALTH,
  fruit: FOOD,
  salad: FOOD,
  cooking: FOOD,
  sleep: REST,
  meditation: CALM,
  prayer: CALM,
  'no-smoking': SMOKE_FREE,
  book: READING,
  study: STUDY,
  languages: STUDY,
  writing: WRITING,
  work: MAKING,
  code: MAKING,
  guitar: MUSIC,
  music: MUSIC,
  painting: ART,
  camera: ART,
  home: CARE,
  plant: CARE,
  pet: CARE,
  savings: SAVINGS,
  people: PEOPLE,
}

export const cheerFor = (icon: HabitIcon | null, tier: Tier): string => (icon ? CHEERS[icon] : GENERAL)[tier]

/**
 * O que falta, sem prometer o que não cabe mais no mês: com menos dias do que
 * vezes, diz até onde ainda dá para chegar. O que as justificativas cobrem não falta.
 */
export function closing({ target, covered, tier, daysLeft }: MonthGoal, count: number, month: string): string {
  const name = formatMonth(month)
  const missing = target - count - covered
  if (missing === 0 && covered > 0) {
    return `Você fez ${count}, e as justificativas cobrem ${covered === 1 ? 'a que faltou' : `as ${covered} que faltaram`}.`
  }
  if (missing === 0) return `Os 100% de ${name} são seus.`
  if (missing < 0) return `Já ${missing === -1 ? 'é' : 'são'} ${-missing} além da meta de ${name}.`
  if (daysLeft === 0) return `${capitalize(name)} fecha com ${count}. Em ${formatMonth(addMonths(month, 1))}, a conta recomeça.`
  if (missing > daysLeft) return `Ainda dá para fechar ${name} com ${count + daysLeft}.`

  const missingText = `${missing === 1 ? 'Falta' : 'Faltam'} ${missing}`
  if (tier === 'start' || tier === 'steady') return `${missingText} para a meta de ${name}.`
  return `${missingText} para os 100%, e ${name} ainda tem ${daysLeft} ${daysLeft === 1 ? 'dia' : 'dias'}. Dá tempo!`
}
