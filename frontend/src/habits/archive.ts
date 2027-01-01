import type { Habit } from '../api/types'
import type { ActionMessages } from '../toast/context'
import { failure } from '../toast/failure'

/** Os avisos de reativar, iguais no calendário e na visão do ano. */
export const unarchiveMessages = ({ name }: Habit): ActionMessages<void> => ({
  loading: 'Reativando hábito…',
  success: `“${name}” reativado, com os dias que já tinha.`,
  error: failure('Não foi possível reativar o hábito.'),
})

const plain = (text: string) => text.trim().toLocaleLowerCase('pt-BR')

/** O hábito arquivado que já usa este nome, sem diferenciar maiúsculas. */
export const archivedNamed = (name: string, archived: Habit[]) =>
  archived.find((habit) => plain(habit.name) === plain(name))
