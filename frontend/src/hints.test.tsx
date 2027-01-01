import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Habit, HabitExcuse } from './api/types'
import App from './App'
import { json } from './test/api'
import { DEV_ANA, DEV_BRUNO, fakeServer, GYM, heldResponse, READING } from './test/habits'
import { hintProblems } from './test/hints'

vi.mock('./lib/leave')

const NOW = new Date(2026, 11, 26, 12)
const TODAY = '2026-12-26'
const failure = () => json(500, {})

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW })
  window.history.replaceState(null, '', '/')
})
afterEach(() => {
  vi.useRealTimers()
})

function open(address = '/') {
  window.history.replaceState(null, '', address)
  render(<App />)
  return userEvent.setup()
}

async function openCalendar(address = '/') {
  const user = open(address)
  await screen.findByRole('heading', { name: 'Esta semana' })
  await waitFor(() => expect(dayButton('10 de')).toBeEnabled())
  return user
}

const dayButton = (day: string) => screen.getByRole('button', { name: new RegExp(`^${day}`) })
const button = (name: string | RegExp) => screen.getByRole('button', { name })

/** Uma justificativa de um dia só. */
const excused = ({ id }: Habit, day = TODAY): HabitExcuse => ({
  id: `e-${id}`,
  habitId: id,
  reason: 'Treino suspenso',
  from: day,
  to: day,
  swaps: [],
})

describe('Toda tela tem dica no que não se explica sozinho', () => {
  it('calendário, com mais hábitos feitos do que cabem no dia', async () => {
    const habits = Array.from({ length: 8 }, (_, index): Habit => ({
      ...(index % 2 ? READING : GYM),
      id: `h-${index}`,
      name: `Hábito ${index}`,
    }))
    fakeServer({ habits, checks: Object.fromEntries(habits.map(({ id }) => [id, ['2026-12-09', TODAY]])) })
    await openCalendar()

    expect(hintProblems()).toEqual([])
  })

  it('calendário vazio, no modo DEV', async () => {
    fakeServer({ user: DEV_ANA, devUsers: [DEV_ANA] })
    await openCalendar()

    expect(hintProblems()).toEqual([])
  })

  it('calendário de um mês passado', async () => {
    fakeServer({ habits: [GYM] })
    await openCalendar('/?mes=2026-10')

    expect(button('Mês atual')).toBeVisible()
    expect(hintProblems()).toEqual([])
  })

  it('calendário que não carregou', async () => {
    fakeServer({ answers: { 'GET /api/habits': failure } })
    open()

    expect(await screen.findByRole('alert')).toBeVisible()
    expect(hintProblems()).toEqual([])
  })

  it('lista de um dia, com e sem hábitos', async () => {
    const server = fakeServer({ habits: [GYM, READING], checks: { [GYM.id]: ['2026-12-09'] } })
    const user = await openCalendar()
    await user.click(dayButton('9 de dezembro'))
    expect(screen.getByRole('dialog')).toBeVisible()
    expect(hintProblems()).toEqual([])

    await user.click(within(screen.getByRole('dialog')).getAllByRole('button', { name: 'Fechar' })[0])
    server.state.habits = []
    await user.click(button('Mês anterior'))
    await waitFor(() => expect(dayButton('10 de novembro')).toBeEnabled())
    await user.click(dayButton('10 de novembro'))
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Novo hábito' })).toBeVisible()
    expect(hintProblems()).toEqual([])
  })

  it('cadastro, edição e confirmação de excluir', async () => {
    fakeServer({ habits: [GYM] })
    const user = await openCalendar()
    await user.click(button('Novo hábito'))
    expect(hintProblems()).toEqual([])

    await user.click(button('Fechar'))
    await user.click(button('Editar Academia'))
    expect(hintProblems()).toEqual([])

    await user.click(button('Excluir hábito'))
    expect(button('Excluir tudo')).toBeVisible()
    expect(hintProblems()).toEqual([])
  })

  it('justificativa nova, já salva e na confirmação de excluir', async () => {
    fakeServer({ habits: [GYM, READING], excuses: [excused(GYM), { ...excused(GYM, '2026-12-01'), id: 'e-antiga' }] })
    const user = await openCalendar()
    // O calendário e o painel, com a pausa e o "Justificado".
    expect(hintProblems()).toEqual([])

    await user.click(button('Justificar Leitura'))
    expect(hintProblems(screen.getByRole('dialog'))).toEqual([])
    await user.click(button('Fechar'))

    await user.click(button('Justificado Academia'))
    expect(hintProblems(screen.getByRole('dialog'))).toEqual([])
    await user.click(button('Excluir justificativa'))
    expect(hintProblems(screen.getByRole('dialog'))).toEqual([])
  })

  it('visão do ano, carregada e com erro', async () => {
    const swaps = [{ date: TODAY, activity: 'Corrida', otherHabitId: null }]
    const server = fakeServer({
      habits: [GYM, READING],
      excuses: [excused(GYM), { ...excused(READING), swaps }],
      answers: { 'GET /api/habits/history': failure },
    })
    const user = open('/ano')
    expect(await screen.findByRole('alert')).toBeVisible()
    expect(hintProblems()).toEqual([])

    server.state.answers = {}
    await user.click(button('Tentar de novo'))
    expect(await screen.findByRole('article', { name: 'Leitura' })).toBeVisible()
    expect(hintProblems()).toEqual([])
  })

  it('hábito arquivado: na visão do ano e no cadastro de outro com o mesmo nome', async () => {
    fakeServer({ habits: [GYM, READING].map((habit) => ({ ...habit, archivedAt: '2026-12-01T12:00:00.000Z' })) })
    const user = await openCalendar()
    await user.click(button('Novo hábito'))
    await user.type(screen.getByLabelText('Qual é o hábito?'), 'Leitura')
    expect(button('Reativar hábito')).toHaveAttribute('title', 'Voltar a acompanhar “Leitura”, em vez de criar outro')
    expect(hintProblems()).toEqual([])

    await user.click(button('Fechar'))
    await user.click(screen.getByRole('link', { name: 'Visão do ano' }))
    expect(await screen.findByRole('button', { name: 'Reativar Academia' })).toHaveAttribute(
      'title',
      'Voltar a acompanhar “Academia”, com os dias que já tinha',
    )
    expect(hintProblems()).toEqual([])
  })

  it.each([
    ['/saiu', 'Você saiu'],
    ['/nao-entrou?motivo=central', 'Não deu para entrar'],
  ])('%s', (address, heading) => {
    fakeServer({ user: null })
    open(address)

    expect(screen.getByRole('heading', { name: heading })).toBeVisible()
    expect(hintProblems()).toEqual([])
  })

  it('escolha do usuário no modo DEV, carregada e com erro', async () => {
    const server = fakeServer({
      user: null,
      devUsers: [DEV_ANA, DEV_BRUNO],
      answers: { 'GET /api/auth/dev/users': failure },
    })
    const user = open('/entrar')
    expect(await screen.findByRole('alert')).toBeVisible()
    expect(hintProblems()).toEqual([])

    server.state.answers = {}
    await user.click(button('Tentar de novo'))
    expect(await screen.findByRole('button', { name: 'Ana Souza' })).toBeEnabled()
    expect(hintProblems()).toEqual([])
  })

  it('app que não abriu', async () => {
    fakeServer({ answers: { 'GET /api/auth/me': () => json(503, { message: 'A Central não respondeu.' }) } })
    open()

    expect(await screen.findByRole('alert')).toBeVisible()
    expect(hintProblems()).toEqual([])
  })
})

describe('Botão bloqueado enquanto a ação corre: a dica diz o motivo', () => {
  /** A ação fica parada: confere a dica dos botões, e só então a API responde (com erro). */
  async function whileWaiting(release: (response: Response) => void, names: string[], hint: string) {
    for (const name of names) {
      expect(button(name)).toBeDisabled()
      expect(button(name)).toHaveAttribute('title', hint)
    }
    expect(hintProblems()).toEqual([])
    await act(async () => release(failure()))
  }

  it('salvar', async () => {
    const { answer, release } = heldResponse()
    fakeServer({ habits: [GYM], answers: { [`PATCH /api/habits/${GYM.id}`]: answer } })
    const user = await openCalendar()
    await user.click(button('Editar Academia'))
    expect(button('Salvar hábito')).toHaveAttribute('title', 'Salvar as mudanças de “Academia”')

    await user.click(button('Salvar hábito'))
    await whileWaiting(release, ['Salvando…', 'Excluir hábito'], 'Espere: o hábito está sendo salvo')
  })

  it('excluir', async () => {
    const { answer, release } = heldResponse()
    fakeServer({ habits: [GYM], answers: { [`DELETE /api/habits/${GYM.id}`]: answer } })
    const user = await openCalendar()
    await user.click(button('Editar Academia'))
    await user.click(button('Excluir hábito'))

    await user.click(button('Excluir tudo'))
    await whileWaiting(release, ['Excluindo…', 'Manter hábito'], 'Espere: o hábito está sendo excluído')
  })

  it('arquivar e reativar', async () => {
    const archiving = heldResponse()
    const unarchiving = heldResponse()
    const path = `/api/habits/${GYM.id}/archive`
    const server = fakeServer({
      habits: [GYM],
      answers: { [`PUT ${path}`]: archiving.answer, [`DELETE ${path}`]: unarchiving.answer },
    })
    const user = await openCalendar()
    await user.click(button('Editar Academia'))
    await user.click(button('Arquivar'))
    await whileWaiting(
      archiving.release,
      ['Arquivando…', 'Excluir hábito', 'Salvar hábito'],
      'Espere: o hábito está sendo arquivado',
    )

    await user.click(button('Fechar'))
    server.state.habits = [{ ...GYM, archivedAt: '2026-12-01T12:00:00.000Z' }]
    await user.click(screen.getByRole('link', { name: 'Visão do ano' }))
    await user.click(await screen.findByRole('button', { name: 'Reativar Academia' }))
    await whileWaiting(unarchiving.release, ['Reativando… Academia'], 'Espere: “Academia” está sendo reativado')
  })

  it('salvar e excluir uma justificativa', async () => {
    const saving = heldResponse()
    const removing = heldResponse()
    const path = `/api/habits/${GYM.id}/excuses/${excused(GYM).id}`
    fakeServer({
      habits: [GYM],
      excuses: [excused(GYM)],
      answers: { [`PUT ${path}`]: saving.answer, [`DELETE ${path}`]: removing.answer },
    })
    const user = await openCalendar()
    await user.click(button('Justificado Academia'))

    await user.click(button('Salvar justificativa'))
    await whileWaiting(
      saving.release,
      ['Salvando…', 'Excluir justificativa', 'Justificar outros dias'],
      'Espere: a justificativa está sendo salva',
    )

    await user.click(button('Excluir justificativa'))
    await user.click(button('Excluir'))
    await whileWaiting(removing.release, ['Excluindo…', 'Manter'], 'Espere: a justificativa está sendo excluída')
  })

  it('sair', async () => {
    const { answer, release } = heldResponse()
    fakeServer({ answers: { 'POST /api/auth/logout': answer } })
    const user = await openCalendar()

    await user.click(button('Sair'))
    await whileWaiting(release, ['Saindo…'], 'Espere: a sessão está sendo encerrada')
  })

  it('entrar, no modo DEV', async () => {
    const { answer, release } = heldResponse()
    fakeServer({ user: null, devUsers: [DEV_ANA, DEV_BRUNO], answers: { 'POST /api/auth/dev/login': answer } })
    const user = open('/entrar')

    await user.click(await screen.findByRole('button', { name: 'Ana Souza' }))
    await whileWaiting(release, ['Entrando…', 'Bruno Lima'], 'Espere: a entrada está em andamento')
  })
})

describe('O que a dica diz', () => {
  it('muda junto com o que o clique vai fazer', async () => {
    fakeServer({ habits: [GYM] })
    const user = await openCalendar()

    const row = () => screen.getByRole('checkbox', { name: /Academia/ })
    expect(row()).toHaveAttribute('title', 'Marcar “Academia” como feito hoje')
    await user.click(row())
    await waitFor(() => expect(row()).toHaveAttribute('title', 'Desmarcar “Academia” hoje'))

    const theme = screen.getByRole('switch', { name: 'Modo escuro' })
    expect(theme).toHaveAttribute('title', 'Mudar para o tema escuro')
    await user.click(theme)
    expect(theme).toHaveAttribute('title', 'Mudar para o tema claro')
  })

  it('num botão bloqueado, explica o motivo', async () => {
    const { answer, release } = heldResponse()
    fakeServer({ habits: [GYM], answers: { [`PUT /api/habits/${GYM.id}/checks/${TODAY}`]: answer } })
    const user = await openCalendar()

    expect(dayButton('27 de dezembro')).toHaveAttribute('title', '27 de dezembro: ainda não chegou')
    expect(button('Próximo mês')).toHaveAttribute('title', 'Este é o mês atual: o próximo ainda não chegou')

    await user.click(screen.getByRole('checkbox', { name: /Academia/ }))
    expect(screen.getByRole('checkbox', { name: /Academia/ })).toHaveAttribute(
      'title',
      'Espere: “Academia” está sendo marcado',
    )
    await act(async () => release(new Response(null, { status: 204 })))
  })

  it('nos dias, enquanto o mês carrega e quando ele não carrega', async () => {
    const { answer, release } = heldResponse()
    fakeServer({ answers: { 'GET /api/habits': answer } })
    open()

    await waitFor(() => expect(dayButton('9 de dezembro')).toHaveAttribute('title', '9 de dezembro: carregando…'))
    await act(async () => release(failure()))
    await waitFor(() => expect(dayButton('9 de dezembro')).toHaveAttribute('title', '9 de dezembro: não carregou'))
  })

  it('no dia, diz o que o clique abre; em cada carimbo, qual hábito foi feito e qual vez foi aquela', async () => {
    fakeServer({ habits: [GYM], checks: { [GYM.id]: ['2026-12-09'] } })
    await openCalendar()

    expect(dayButton('26 de dezembro')).toHaveAttribute('title', 'Hoje, 26 de dezembro: abrir para marcar os hábitos')
    const day = dayButton('9 de dezembro')
    expect(day).toHaveAttribute('title', '9 de dezembro: abrir para marcar os hábitos')
    expect(within(day).getByTitle('“Academia”, 9 de dezembro: 1ª vez em dezembro')).toBeInTheDocument()
    // A dica do carimbo não entra no que o leitor de tela lê: o dia já diz o que foi feito.
    expect(day).toHaveAccessibleName('9 de dezembro, quarta-feira. Feito: Academia')
  })

  it('no carimbo, conta até aquele dia, não até hoje', async () => {
    // Começou no dia 1 e, no dia 20, estava na 14ª vez.
    const days = [1, 2, 3, 5, 6, 8, 9, 11, 12, 14, 15, 17, 18, 20, 22, 24]
    fakeServer({
      habits: [GYM],
      checks: { [GYM.id]: days.map((day) => `2026-12-${String(day).padStart(2, '0')}`) },
    })
    await openCalendar()

    const stampOf = (day: string) => dayButton(day).querySelector('[data-filled]')
    expect(stampOf('1 de')).toHaveAttribute('title', '“Academia”, 1 de dezembro: 1ª vez em dezembro')
    expect(stampOf('20 de')).toHaveAttribute('title', '“Academia”, 20 de dezembro: 14ª vez em dezembro')
    expect(stampOf('24 de')).toHaveAttribute('title', '“Academia”, 24 de dezembro: 16ª vez em dezembro')
  })

  it('no carimbo de um hábito que vem de outros meses, conta também desde o início', async () => {
    fakeServer({
      habits: [GYM],
      checks: { [GYM.id]: ['2025-12-31', '2026-10-06', '2026-11-29', '2026-12-01', '2026-12-09'] },
    })
    const user = await openCalendar()

    const stampOf = (day: string) => dayButton(day).querySelector('[data-filled]')
    expect(stampOf('9 de')).toHaveAttribute(
      'title',
      '“Academia”, 9 de dezembro: 2ª vez em dezembro, 5ª desde o início',
    )

    // No mês anterior, a conta para nele: dezembro ainda não tinha acontecido.
    await user.click(button('Mês anterior'))
    await waitFor(() => expect(dayButton('29 de novembro')).toBeEnabled())
    expect(stampOf('29 de')).toHaveAttribute(
      'title',
      '“Academia”, 29 de novembro: 1ª vez em novembro, 3ª desde o início',
    )
  })

  it('no carimbo, não arrisca um número enquanto o mês não carregou', async () => {
    const server = fakeServer({ habits: [GYM], checks: { [GYM.id]: ['2026-11-03', '2026-11-29'] } })
    const user = await openCalendar()
    const { answer, release } = heldResponse()
    server.state.answers = { 'GET /api/habits/history': answer }

    await user.click(button('Mês anterior'))
    expect(dayButton('29 de novembro').querySelector('[data-filled]')).toHaveAttribute(
      'title',
      '“Academia” feito em 29 de novembro',
    )
    await act(async () => release(failure()))
  })

  it('no "+2" do dia, cita os hábitos que não couberam', async () => {
    const habits = Array.from({ length: 7 }, (_, index): Habit => ({ ...GYM, id: `h-${index}`, name: `Hábito ${index}` }))
    fakeServer({ habits, checks: Object.fromEntries(habits.map(({ id }) => [id, ['2026-12-09']])) })
    await openCalendar()

    expect(within(dayButton('9 de dezembro')).getByText('+2')).toHaveAttribute(
      'title',
      'Feitos também: “Hábito 5” (1ª vez em dezembro), “Hábito 6” (1ª vez em dezembro)',
    )
  })

  it('na pausa do dia, qual hábito e por quê; no "+3", separa os feitos dos justificados', async () => {
    const habits = Array.from({ length: 8 }, (_, index): Habit => ({ ...GYM, id: `h-${index}`, name: `H${index}` }))
    fakeServer({
      habits,
      checks: Object.fromEntries(habits.slice(0, 6).map(({ id }) => [id, ['2026-12-09']])),
      excuses: [
        excused(habits[0], '2026-12-08'),
        excused(habits[6], '2026-12-09'),
        {
          ...excused(habits[7], '2026-12-09'),
          swaps: [{ date: '2026-12-09', activity: 'Corrida', otherHabitId: null }],
        },
      ],
    })
    await openCalendar()

    expect(within(dayButton('8 de dezembro')).getByTestId('justificado').parentElement).toHaveAttribute(
      'title',
      '“H0”, 8 de dezembro: justificado. Treino suspenso',
    )
    expect(within(dayButton('9 de dezembro')).getByText('+3')).toHaveAttribute(
      'title',
      'Feitos também: “H5” (1ª vez em dezembro). Justificados: “H6”, “H7” (trocado por Corrida)',
    )
  })

  it('no "Justificar", muda quando o dia já tem justificativa', async () => {
    fakeServer({ habits: [GYM, READING], excuses: [excused(GYM)] })
    await openCalendar()

    expect(button('Justificar Leitura')).toHaveAttribute(
      'title',
      'Justificar “Leitura” hoje, sem perder a meta',
    )
    expect(button('Justificado Academia')).toHaveAttribute(
      'title',
      '“Academia” está justificado hoje: 26 de dezembro. Abra para ver ou mudar',
    )
  })

  it('na troca: o botão, o sinal do dia e a janela', async () => {
    const swaps = [{ date: '2026-12-25', activity: 'Corrida', otherHabitId: null }]
    fakeServer({ habits: [GYM, READING], excuses: [{ ...excused(GYM), from: '2026-12-25', swaps }] })
    const user = await openCalendar()

    expect(within(dayButton('25 de dezembro')).getByTestId('trocado').parentElement).toHaveAttribute(
      'title',
      '“Academia”, 25 de dezembro: trocado por Corrida. Treino suspenso',
    )
    expect(button(/^Trocou por algo/)).toHaveAttribute('title', 'Dizer o que você fez no lugar de “Academia” hoje')

    await user.click(dayButton('25 de dezembro'))
    const list = screen.getByRole('dialog')
    expect(hintProblems(list)).toEqual([])
    await user.click(within(list).getByRole('button', { name: /^Trocado por Corrida/ }))

    const swap = screen.getAllByRole('dialog')[1]
    expect(hintProblems(swap)).toEqual([])
    expect(within(swap).getByLabelText('25/12').closest('label')).toHaveAttribute(
      'title',
      '25 de dezembro: já trocado por Corrida',
    )
    expect(within(swap).getByRole('button', { name: 'Não troquei por nada' })).toHaveAttribute(
      'title',
      'Desfazer a troca. A justificativa continua',
    )
  })

  it('na troca sendo salva, o motivo de cada botão bloqueado', async () => {
    const { answer, release } = heldResponse()
    fakeServer({
      habits: [GYM],
      excuses: [excused(GYM)],
      answers: { [`PUT /api/habits/${GYM.id}/excuses/e-${GYM.id}/swaps`]: answer },
    })
    const user = await openCalendar()
    await user.click(button(/^Trocou por algo/))
    await user.click(screen.getByLabelText('Pular corda'))
    await user.click(button('Salvar troca'))

    expect(button('Salvando…')).toHaveAttribute('title', 'Espere: a troca está sendo salva')
    expect(hintProblems(screen.getByRole('dialog'))).toEqual([])
    await act(async () => release(failure()))
  })

  it('nas setas, diz para onde vão', async () => {
    fakeServer({
      habits: [GYM],
      createdAt: { [GYM.id]: '2025-09-10T12:00:00.000Z' },
    })
    const user = await openCalendar('/?mes=2026-10')
    expect(button('Mês anterior')).toHaveAttribute('title', 'Ver setembro de 2026')
    expect(button('Próximo mês')).toHaveAttribute('title', 'Ver novembro de 2026')
    expect(button('Mês atual')).toHaveAttribute('title', 'Voltar para dezembro de 2026')

    await user.click(screen.getByRole('link', { name: 'Visão do ano' }))
    await screen.findByRole('article', { name: 'Academia' })
    expect(button('Ano anterior')).toHaveAttribute('title', 'Ver o ano de 2025')
    expect(button('Próximo ano')).toHaveAttribute('title', 'Este é o ano atual: o próximo ainda não chegou')
    await user.click(button('Ano anterior'))
    expect(button('Ano anterior')).toHaveAttribute('title', 'Nenhum hábito começou antes de 2025')
  })

  it('no "Sair", avisa que a saída vale também para a Central; no modo DEV, que volta à escolha', async () => {
    const server = fakeServer({ habits: [GYM] })
    await openCalendar()
    expect(button('Sair')).toHaveAttribute('title', 'Encerrar a sessão aqui, na Central e nos outros apps')

    server.state.user = DEV_BRUNO
    await act(async () => void document.dispatchEvent(new Event('visibilitychange')))
    await screen.findByText('Bruno Lima')
    expect(button('Sair')).toHaveAttribute('title', 'Encerrar a sessão e escolher outro usuário')
    expect(screen.getByText('Modo DEV')).toHaveAttribute('title', 'Usuários de teste: a entrada não passa pela Central')
  })

  it('na linha do cabeçalho, que o app espera o servidor', async () => {
    const { answer, release } = heldResponse()
    fakeServer({ answers: { 'GET /api/habits': answer } })
    open()

    expect(await screen.findByTestId('atividade-da-api')).toHaveAttribute('title', 'Esperando a resposta do servidor')
    await act(async () => release(json(200, [])))
  })
})
