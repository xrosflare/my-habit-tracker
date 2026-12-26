/** "quarta-feira" → "Quarta-feira". */
export function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase('pt-BR') + text.slice(1)
}

/** "1 vez", "12 vezes". */
export const times = (count: number) => `${count} ${count === 1 ? 'vez' : 'vezes'}`

/** A letra (ou número) do carimbo: a primeira do nome, sem pontuação. Vazio se não houver. */
export function initialOf(name: string): string {
  return /[\p{L}\p{N}]/u.exec(name)?.[0].toLocaleUpperCase('pt-BR') ?? ''
}
