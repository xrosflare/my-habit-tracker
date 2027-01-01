import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Habit, HabitExcuse } from './api/types'
import App from './App'
import { leaveFor } from './lib/leave'
import { json } from './test/api'
import {
  ANA,
  BRUNO,
  CENTRAL_SIGN_OUT,
  DEV_ANA,
  DEV_BRUNO,
  fakeServer,
  GYM,
  heldResponse,
  READING,
} from './test/habits'

// O jsdom não navega: o teste confere para onde o app mandaria o navegador.
vi.mock('./lib/leave')

// Sábado, 26 de dezembro de 2026: último dia da semana de 20 a 26.
const NOW = new Date(2026, 11, 26, 12)
const TODAY = '2026-12-26'
const CHECK_TODAY = `PUT /api/habits/${GYM.id}/checks/${TODAY}`

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW })
  window.history.replaceState(null, '', '/')
  vi.mocked(leaveFor).mockClear()
})
afterEach(() => {
  vi.useRealTimers()
})

/** Os avisos na tela, com a cor da lâmpada (`data-kind`). */
const toasts = () => within(screen.getByRole('region', { name: 'Notificações' })).getAllByRole('listitem')

/** Abre o app já com sessão e espera o calendário carregar. */
async function openCalendar() {
  const user = userEvent.setup()
  render(<App />)
  await screen.findByRole('heading', { name: 'Esta semana' })
  await waitFor(() => expect(screen.getByRole('button', { name: /^26 de dezembro/ })).toBeEnabled())
  return user
}

const dayButton = (day: string) => screen.getByRole('button', { name: new RegExp(`^${day},`) })
const habitRow = (name: RegExp) => screen.getByRole('checkbox', { name })

/** A ida à Central, com a página de volta e a marca de quem acabou de entrar. */
const loginTo = (path: string) => `/api/auth/oidc/central/login?redirectTo=${encodeURIComponent(`${path}#entrou`)}`

/** A aba volta para a frente. */
const showTab = () => act(async () => void document.dispatchEvent(new Event('visibilitychange')))

describe('Entrada pela Central', () => {
  it('sem sessão, vai para a Central sem mostrar nada do app', async () => {
    fakeServer({ user: null })
    render(<App />)

    expect(await screen.findByText('Só um instante…')).toBeVisible()
    expect(leaveFor).toHaveBeenCalledExactlyOnceWith(loginTo('/'))
    expect(screen.queryByRole('banner')).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Notificações' })).not.toBeInTheDocument()
  })

  it('pede para voltar à página que a pessoa abriu', async () => {
    window.history.replaceState(null, '', '/ano?ano=2025')
    fakeServer({ user: null })
    render(<App />)

    await waitFor(() => expect(leaveFor).toHaveBeenCalledExactlyOnceWith(loginTo('/ano?ano=2025')))
  })

  it('com sessão, mostra o nome que veio da Central', async () => {
    fakeServer({ user: { ...ANA, username: null } })
    await openCalendar()

    expect(screen.getByText('Ana Souza')).toBeVisible()
    expect(screen.getByRole('link', { name: 'Voltar para a Central' })).toHaveAttribute('href', '/api/auth/central')
    expect(leaveFor).not.toHaveBeenCalled()
  })

  it('voltou da Central e a sessão não ficou: explica, em vez de ir e voltar para sempre', async () => {
    window.history.replaceState(null, '', '/ano?ano=2025#entrou')
    fakeServer({ user: null })
    render(<App />)

    await waitFor(() => expect(leaveFor).toHaveBeenCalledExactlyOnceWith('/nao-entrou?motivo=sessao'))
  })

  it('voltou da Central com a sessão aberta: a marca sai do endereço', async () => {
    window.history.replaceState(null, '', '/?mes=2026-11#entrou')
    const server = fakeServer({ habits: [GYM] })
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'novembro 2026' })).toBeVisible()
    expect(window.location.hash).toBe('')
    expect(window.location.search).toBe('?mes=2026-11')

    // Perder a sessão depois disso é um login novo, não a volta que falhou.
    server.state.user = null
    await showTab()
    await waitFor(() => expect(leaveFor).toHaveBeenCalledExactlyOnceWith(loginTo('/?mes=2026-11')))
  })

  it('com a Central fora do ar, mostra o motivo e deixa tentar de novo', async () => {
    const message = 'A Central não respondeu. Tente de novo em instantes.'
    const server = fakeServer({ habits: [GYM], answers: { 'GET /api/auth/me': () => json(503, { message }) } })
    const user = userEvent.setup()
    render(<App />)

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(leaveFor).not.toHaveBeenCalled()

    server.state.answers = {}
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByRole('heading', { name: 'Esta semana' })).toBeVisible()
  })
})

describe('Sessão', () => {
  it('"Sair" encerra a sessão aqui e segue para a saída da Central', async () => {
    const { calls } = fakeServer({ habits: [GYM] })
    const user = await openCalendar()

    await user.click(screen.getByRole('button', { name: 'Sair' }))

    await waitFor(() => expect(leaveFor).toHaveBeenCalledExactlyOnceWith(CENTRAL_SIGN_OUT))
    expect(calls('POST')).toEqual([{ path: '/api/auth/logout', body: undefined }])
    expect(screen.queryByRole('heading', { name: 'Esta semana' })).not.toBeInTheDocument()
  })

  it('enquanto sai, o botão fica bloqueado; se falhar, avisa e a pessoa continua dentro', async () => {
    const { answer, release } = heldResponse()
    fakeServer({ answers: { 'POST /api/auth/logout': answer } })
    const user = await openCalendar()

    await user.click(screen.getByRole('button', { name: 'Sair' }))
    expect(screen.getByRole('button', { name: 'Saindo…' })).toBeDisabled()
    await act(async () => release(json(503, { message: 'A Central não respondeu.' })))

    expect(await screen.findByRole('button', { name: 'Sair' })).toBeEnabled()
    expect(toasts()[0]).toHaveAttribute('data-kind', 'error')
    expect(toasts()[0]).toHaveTextContent('Não foi possível sair.')
    expect(toasts()[0]).toHaveTextContent('A Central não respondeu.')
    expect(leaveFor).not.toHaveBeenCalled()
  })

  it('sessão encerrada no servidor: aviso âmbar, e vai para a Central uma vez só', async () => {
    const server = fakeServer({ habits: [GYM] })
    const user = await openCalendar()

    server.state.user = null
    // A troca de mês faz mais de uma leitura, e todas voltam com 401.
    await user.click(screen.getByRole('button', { name: 'Mês anterior' }))

    expect(await screen.findByText('Só um instante…')).toBeVisible()
    expect(leaveFor).toHaveBeenCalledOnce()
    expect(toasts()).toHaveLength(1)
    expect(toasts()[0]).toHaveAttribute('data-kind', 'warning')
    expect(toasts()[0]).toHaveTextContent('Sua sessão terminou')
  })

  it('quem saiu em outra aba perde o calendário assim que volta para esta', async () => {
    const server = fakeServer({ habits: [GYM] })
    await openCalendar()

    server.state.user = null
    await showTab()

    await waitFor(() => expect(leaveFor).toHaveBeenCalledExactlyOnceWith(loginTo('/')))
    expect(screen.queryByRole('heading', { name: 'Esta semana' })).not.toBeInTheDocument()
  })

  it('outra conta entrou em outra aba: a tela passa a ser a dela', async () => {
    const server = fakeServer({ habits: [GYM] })
    await openCalendar()

    server.state.user = BRUNO
    server.state.habits = [READING]
    await showTab()

    expect(await screen.findByText('Bruno Lima')).toBeVisible()
    expect(await screen.findByRole('checkbox', { name: /Leitura/ })).toBeVisible()
    expect(screen.queryByRole('checkbox', { name: /Academia/ })).not.toBeInTheDocument()
  })

  it('Central fora do ar com o calendário aberto: voltar para a aba não tira a pessoa da tela', async () => {
    const server = fakeServer({ habits: [GYM] })
    await openCalendar()

    server.state.answers = { 'GET /api/auth/me': () => json(503, { message: 'A Central não respondeu.' }) }
    await showTab()

    expect(screen.getByRole('heading', { name: 'Esta semana' })).toBeVisible()
    expect(leaveFor).not.toHaveBeenCalled()
  })

  it('o botão Voltar do navegador não mostra o app de quem já saiu', async () => {
    const server = fakeServer({ habits: [GYM] })
    const user = await openCalendar()
    await user.click(screen.getByRole('button', { name: 'Sair' }))
    await screen.findByText('Só um instante…')

    server.state.user = null
    await act(async () => void window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })))

    await waitFor(() => expect(leaveFor).toHaveBeenLastCalledWith(loginTo('/')))
    expect(screen.queryByRole('heading', { name: 'Esta semana' })).not.toBeInTheDocument()
  })
})

describe('Páginas fora do app', () => {
  it('"/saiu" confirma a saída e não abre o login sozinha', async () => {
    window.history.replaceState(null, '', '/saiu')
    const { calls } = fakeServer({ user: null })
    render(<App />)

    expect(screen.getByRole('heading', { name: 'Você saiu' })).toBeVisible()
    expect(screen.getByText(/na Central e nos outros apps que estavam abertos/)).toBeVisible()
    expect(screen.getByRole('link', { name: 'Entrar de novo' })).toHaveAttribute('href', loginTo('/'))
    expect(calls('GET')).toEqual([])
    expect(leaveFor).not.toHaveBeenCalled()
  })

  it.each([
    ['?motivo=central', 'A Central não respondeu'],
    ['?motivo=recusado', 'A Central não liberou a sua entrada'],
    ['?motivo=expirou', 'O pedido de login venceu'],
    ['?motivo=sessao', 'O navegador não guardou a sua entrada'],
    ['?motivo=<b>oi</b>', 'O login foi interrompido'],
    ['', 'O login foi interrompido'],
  ])('"/nao-entrou%s" explica o que houve', (search, text) => {
    window.history.replaceState(null, '', `/nao-entrou${search}`)
    const { calls } = fakeServer({ user: null })
    render(<App />)

    expect(screen.getByRole('heading', { name: 'Não deu para entrar' })).toBeVisible()
    expect(screen.getByRole('alert')).toHaveTextContent(text)
    expect(screen.getByRole('link', { name: 'Tentar de novo' })).toHaveAttribute('href', loginTo('/'))
    expect(calls('GET')).toEqual([])
  })
})

describe('Modo DEV', () => {
  const devUsers = [DEV_ANA, DEV_BRUNO]

  /** Abre a tela de escolha, para onde a API leva quem está sem sessão. */
  async function openChoice(address = '/entrar') {
    window.history.replaceState(null, '', address)
    const user = userEvent.setup()
    render(<App />)
    await screen.findByRole('heading', { name: 'Quem vai marcar hoje?' })
    return user
  }

  it('escolher um usuário fictício abre o calendário dele, sem passar pela Central', async () => {
    const { calls } = fakeServer({ user: null, devUsers, habits: [GYM] })
    const user = await openChoice()
    expect(screen.getByText(/sem senha e sem a Central/)).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Bruno Lima' }))

    expect(await screen.findByRole('heading', { name: 'Esta semana' })).toBeVisible()
    expect(screen.getByText('Bruno Lima')).toBeVisible()
    expect(calls('POST')).toEqual([{ path: '/api/auth/dev/login', body: { userId: DEV_BRUNO.id } }])
    expect(window.location.pathname).toBe('/')
    expect(leaveFor).not.toHaveBeenCalled()
  })

  it('o cabeçalho avisa que é o modo DEV, no lugar do atalho da Central', async () => {
    fakeServer({ user: DEV_ANA, devUsers })
    await openCalendar()

    expect(screen.getByText('Modo DEV')).toBeVisible()
    expect(screen.queryByRole('link', { name: 'Voltar para a Central' })).not.toBeInTheDocument()
  })

  it('volta à página que a pessoa tinha aberto, sem a marca no endereço', async () => {
    fakeServer({ user: null, devUsers })
    const user = await openChoice(`/entrar?voltar=${encodeURIComponent('/ano?ano=2025#entrou')}`)

    await user.click(screen.getByRole('button', { name: 'Ana Souza' }))

    expect(await screen.findByRole('heading', { name: '2025' })).toBeVisible()
    await waitFor(() => expect(window.location.hash).toBe(''))
    expect(window.location.pathname + window.location.search).toBe('/ano?ano=2025')
  })

  it.each(['https://malicioso.exemplo.com', '//malicioso.exemplo.com', '/\\malicioso.exemplo.com', '/\t/malicioso', ''])(
    'não sai do site por causa de "?voltar=%s"',
    async (back) => {
      fakeServer({ user: null, devUsers })
      const user = await openChoice(`/entrar?voltar=${encodeURIComponent(back)}`)

      await user.click(screen.getByRole('button', { name: 'Ana Souza' }))

      expect(await screen.findByRole('heading', { name: 'Esta semana' })).toBeVisible()
      expect(window.location.pathname).toBe('/')
    },
  )

  it('enquanto entra, os botões ficam bloqueados; se falhar, avisa em vermelho', async () => {
    const { answer, release } = heldResponse()
    fakeServer({ user: null, devUsers, answers: { 'POST /api/auth/dev/login': answer } })
    const user = await openChoice()

    await user.click(screen.getByRole('button', { name: 'Ana Souza' }))
    expect(screen.getByRole('button', { name: 'Entrando…' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Bruno Lima' })).toBeDisabled()
    await act(async () => release(json(500, { message: 'O banco não respondeu.' })))

    expect(await screen.findByRole('button', { name: 'Ana Souza' })).toBeEnabled()
    expect(toasts()[0]).toHaveAttribute('data-kind', 'error')
    expect(toasts()[0]).toHaveTextContent('Não foi possível entrar.')
    expect(toasts()[0]).toHaveTextContent('O banco não respondeu.')
  })

  it('"Sair" volta à escolha', async () => {
    fakeServer({ user: DEV_ANA, devUsers })
    const user = await openCalendar()

    await user.click(screen.getByRole('button', { name: 'Sair' }))

    await waitFor(() => expect(leaveFor).toHaveBeenCalledExactlyOnceWith('/entrar'))
  })

  it('se a lista não carregar, explica e deixa tentar de novo', async () => {
    window.history.replaceState(null, '', '/entrar')
    const server = fakeServer({
      user: null,
      devUsers,
      answers: { 'GET /api/auth/dev/users': () => json(500, { message: 'Erro' }) },
    })
    const user = userEvent.setup()
    render(<App />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Confira se a API está rodando')

    server.state.answers = {}
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByRole('button', { name: 'Ana Souza' })).toBeEnabled()
  })

  it('em PROD a tela não existe: leva ao app, que vai para a Central', async () => {
    window.history.replaceState(null, '', '/entrar')
    fakeServer({ user: null })
    render(<App />)

    await waitFor(() => expect(leaveFor).toHaveBeenCalledExactlyOnceWith(loginTo('/')))
    expect(screen.queryByRole('heading', { name: 'Quem vai marcar hoje?' })).not.toBeInTheDocument()
  })
})

describe('Calendário', () => {
  it('mostra o mês atual, com hoje destacado, os dias feitos e os futuros bloqueados', async () => {
    fakeServer({ habits: [GYM, READING], checks: { [GYM.id]: ['2026-12-09'], [READING.id]: ['2026-12-09'] } })
    await openCalendar()

    expect(screen.getByRole('heading', { name: 'dezembro 2026' })).toBeVisible()
    expect(dayButton('26 de dezembro')).toHaveAttribute('aria-current', 'date')
    expect(dayButton('9 de dezembro')).toHaveAccessibleName(
      '9 de dezembro, quarta-feira. Feito: Academia, Leitura',
    )
    expect(dayButton('10 de dezembro')).toHaveAccessibleName('10 de dezembro, quinta-feira. Nada marcado')
    expect(dayButton('27 de dezembro')).toBeDisabled()
  })

  it('conta só os dias desta semana, de domingo a sábado', async () => {
    fakeServer({
      habits: [GYM],
      // 19 é o sábado da semana anterior.
      checks: { [GYM.id]: ['2026-12-19', '2026-12-20', '2026-12-23'] },
    })
    await openCalendar()

    expect(screen.getByText('20 a 26 de dezembro')).toBeVisible()
    expect(habitRow(/Academia/)).toHaveTextContent('2 de 3')
  })

  it('conta quantas vezes cada hábito foi feito no mês corrente, do dia 1 ao último', async () => {
    fakeServer({
      habits: [GYM, READING],
      checks: {
        // 30 de novembro vem junto, por completar a primeira semana, mas é de outro mês.
        [GYM.id]: ['2026-11-30', '2026-12-01', '2026-12-09', '2026-12-23'],
        [READING.id]: ['2026-12-05'],
      },
    })
    await openCalendar()

    expect(habitRow(/Academia/)).toHaveTextContent('3 vezes em dezembro')
    expect(habitRow(/Leitura/)).toHaveTextContent('1 vez em dezembro')
  })

  it('a contagem do mês sobe ao marcar e desce ao desmarcar', async () => {
    fakeServer({ habits: [GYM], checks: { [GYM.id]: ['2026-12-01'] } })
    const user = await openCalendar()

    await user.click(habitRow(/Academia/))
    await waitFor(() => expect(habitRow(/Academia/)).toHaveTextContent('2 vezes em dezembro'))

    await user.click(habitRow(/Academia/))
    await waitFor(() => expect(habitRow(/Academia/)).toHaveTextContent('1 vez em dezembro'))
  })

  it('ao olhar um mês antigo, o painel continua contando o mês corrente inteiro', async () => {
    fakeServer({
      habits: [GYM],
      // Dias 2 e 9 de dezembro ficam fora da folha de outubro e da semana de hoje.
      checks: { [GYM.id]: ['2026-10-06', '2026-12-02', '2026-12-09', '2026-12-21'] },
    })
    const user = await openCalendar()

    await user.click(screen.getByRole('button', { name: 'Mês anterior' }))
    await user.click(screen.getByRole('button', { name: 'Mês anterior' }))
    await waitFor(() => expect(dayButton('6 de outubro')).toHaveAccessibleName(/Feito: Academia$/))

    expect(habitRow(/Academia/)).toHaveTextContent('3 vezes em dezembro')
  })

  it('a lista do dia diz qual vez foi aquela, sem depender do mouse', async () => {
    fakeServer({
      habits: [GYM, READING],
      checks: { [GYM.id]: ['2026-11-10', '2026-11-12', '2026-12-01', '2026-12-09', '2026-12-20'] },
    })
    const user = await openCalendar()

    await user.click(dayButton('9 de dezembro'))
    const row = (name: RegExp) => within(screen.getByRole('dialog')).getByRole('checkbox', { name })
    expect(row(/Academia/)).toHaveTextContent('2ª vez em dezembro, 4ª desde o início')
    // Não foi feito no dia: não há vez para contar.
    expect(row(/Leitura/)).not.toHaveTextContent('vez em')

    await user.click(row(/Leitura/))
    await waitFor(() => expect(row(/Leitura/)).toHaveTextContent('1ª vez em dezembro'))
  })

  it('marcar hoje completa a meta: a barra acende e o aviso verde comemora', async () => {
    const { calls } = fakeServer({ habits: [GYM], checks: { [GYM.id]: ['2026-12-21', '2026-12-23'] } })
    const user = await openCalendar()
    expect(habitRow(/Academia/)).not.toBeChecked()

    await user.click(habitRow(/Academia/))

    await waitFor(() => expect(habitRow(/Academia/)).toBeChecked())
    expect(habitRow(/Academia/)).toHaveTextContent('3 de 3, meta batida')
    expect(dayButton('26 de dezembro')).toHaveAccessibleName(/Feito: Academia$/)
    expect(calls('PUT')).toEqual([{ path: `/api/habits/${GYM.id}/checks/${TODAY}`, body: undefined }])
    expect(toasts()[0]).toHaveAttribute('data-kind', 'success')
    expect(toasts()[0]).toHaveTextContent('“Academia”: 26 de dezembro marcado.')
    expect(toasts()[0]).toHaveTextContent('Meta da semana batida: 3 de 3.')
  })

  it('o dia mostra a imagem do hábito feito, com o traço de feito', async () => {
    fakeServer({ habits: [GYM, READING], checks: { [GYM.id]: ['2026-12-09'], [READING.id]: ['2026-12-09'] } })
    await openCalendar()

    const day = dayButton('9 de dezembro')
    expect(day.querySelector('[data-icon="dumbbell"] svg')).toBeInTheDocument()
    // Sem imagem escolhida, fica a inicial.
    expect(within(day).getByText('L')).toBeInTheDocument()
    expect(within(day).getAllByTestId('feito')).toHaveLength(2)
    expect(within(dayButton('10 de dezembro')).queryByTestId('feito')).not.toBeInTheDocument()
  })

  it('o traço de feito aparece ao marcar e some ao desmarcar', async () => {
    fakeServer({ habits: [GYM] })
    const user = await openCalendar()
    expect(within(habitRow(/Academia/)).queryByTestId('feito')).not.toBeInTheDocument()

    await user.click(habitRow(/Academia/))
    expect(await within(habitRow(/Academia/)).findByTestId('feito')).toBeInTheDocument()

    await user.click(habitRow(/Academia/))
    await waitFor(() => expect(within(habitRow(/Academia/)).queryByTestId('feito')).not.toBeInTheDocument())
  })

  it('clicar de novo desmarca', async () => {
    const { calls } = fakeServer({ habits: [GYM], checks: { [GYM.id]: [TODAY] } })
    const user = await openCalendar()

    await user.click(habitRow(/Academia/))

    await waitFor(() => expect(habitRow(/Academia/)).not.toBeChecked())
    expect(habitRow(/Academia/)).toHaveTextContent('0 de 3')
    expect(calls('DELETE')).toHaveLength(1)
  })

  it('enquanto marca, a linha fica bloqueada e diz o que está fazendo', async () => {
    const { answer, release } = heldResponse()
    fakeServer({ habits: [GYM], answers: { [CHECK_TODAY]: answer } })
    const user = await openCalendar()

    await user.click(habitRow(/Academia/))
    expect(habitRow(/Academia/)).toBeDisabled()
    expect(habitRow(/Academia/)).toHaveTextContent('Marcando…')

    await act(async () => release(new Response(null, { status: 204 })))
    await waitFor(() => expect(habitRow(/Academia/)).toBeEnabled())
  })

  it('se a API falhar, o dia continua sem marca e o aviso é vermelho', async () => {
    fakeServer({ habits: [GYM], answers: { [CHECK_TODAY]: () => json(500, {}) } })
    const user = await openCalendar()

    await user.click(habitRow(/Academia/))

    await waitFor(() => expect(habitRow(/Academia/)).toBeEnabled())
    expect(habitRow(/Academia/)).not.toBeChecked()
    expect(toasts()[0]).toHaveAttribute('data-kind', 'error')
    expect(toasts()[0]).toHaveTextContent('Não foi possível marcar o dia.')
  })

  it('clicar num dia passado abre a lista para marcar aquele dia', async () => {
    const { calls } = fakeServer({ habits: [GYM, READING] })
    const user = await openCalendar()

    await user.click(dayButton('9 de dezembro'))
    const dialog = screen.getByRole('dialog', { name: 'Quarta-feira, 9 de dezembro' })
    await user.click(within(dialog).getByRole('checkbox', { name: /Leitura/ }))

    await waitFor(() => expect(within(dialog).getByRole('checkbox', { name: /Leitura/ })).toBeChecked())
    expect(within(dialog).getByRole('checkbox', { name: /Academia/ })).not.toBeChecked()
    expect(calls('PUT')[0].path).toBe(`/api/habits/${READING.id}/checks/2026-12-09`)
  })

  it('volta um mês, guarda na URL, e a semana atual continua certa', async () => {
    fakeServer({ habits: [GYM], checks: { [GYM.id]: ['2026-11-10', '2026-12-21'] } })
    const user = await openCalendar()
    expect(screen.getByRole('button', { name: 'Próximo mês' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Mês anterior' }))

    expect(screen.getByRole('heading', { name: 'novembro 2026' })).toBeVisible()
    expect(window.location.search).toBe('?mes=2026-11')
    await waitFor(() => expect(dayButton('10 de novembro')).toHaveAccessibleName(/Feito: Academia$/))
    expect(habitRow(/Academia/)).toHaveTextContent('1 de 3')

    await user.click(screen.getByRole('button', { name: 'Mês atual' }))
    expect(screen.getByRole('heading', { name: 'dezembro 2026' })).toBeVisible()
    expect(window.location.search).toBe('')
  })

  it.each(['?mes=2027-05', '?mes=abc', '?mes=2026-13'])('URL %s mostra o mês atual', async (search) => {
    window.history.replaceState(null, '', `/${search}`)
    fakeServer()
    await openCalendar()

    expect(screen.getByRole('heading', { name: 'dezembro 2026' })).toBeVisible()
  })

  it('se a carga falhar, dá para tentar de novo', async () => {
    const server = fakeServer({ habits: [GYM], answers: { 'GET /api/habits': () => json(500, {}) } })
    const user = userEvent.setup()
    render(<App />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar os hábitos')
    server.state.answers = {}
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))

    expect(await screen.findByRole('checkbox', { name: /Academia/ })).toBeEnabled()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('uma marca feita durante a troca de mês não some quando a leitura antiga chega', async () => {
    const server = fakeServer({ habits: [GYM] })
    const user = await openCalendar()
    const { answer, release } = heldResponse()

    // A leitura do mês anterior sai antes da marca e só responde depois dela.
    server.state.answers = { 'GET /api/habits/history': answer }
    await user.click(screen.getByRole('button', { name: 'Mês anterior' }))
    server.state.answers = {}
    await user.click(habitRow(/Academia/))
    await waitFor(() => expect(habitRow(/Academia/)).toBeChecked())
    await act(async () => release(json(200, [])))

    await waitFor(() => expect(dayButton('10 de novembro')).toBeEnabled())
    expect(habitRow(/Academia/)).toBeChecked()
  })
})

describe('Cadastro de hábito', () => {
  const NAME_HELP = 'Até 60 letras, com os espaços.'

  it('mostra o limite do nome embaixo do campo, também para o leitor de tela', async () => {
    fakeServer()
    const user = await openCalendar()

    await user.click(screen.getByRole('button', { name: 'Novo hábito' }))

    const field = screen.getByLabelText('Qual é o hábito?')
    expect(screen.getByText(NAME_HELP)).toBeVisible()
    expect(field).toHaveAccessibleDescription(NAME_HELP)
    await user.click(field)
    await user.paste('a'.repeat(61))
    expect(field).toHaveValue('a'.repeat(60))
  })

  it('pergunta quantas vezes por semana e cria o hábito com a primeira cor livre', async () => {
    const { calls } = fakeServer({ habits: [GYM] })
    const user = await openCalendar()

    await user.click(screen.getByRole('button', { name: 'Novo hábito' }))
    await user.type(screen.getByLabelText('Qual é o hábito?'), '  Violão ')
    const goals = screen.getByRole('group', { name: 'Quantas vezes por semana você pretende fazer?' })
    await user.click(within(goals).getByRole('radio', { name: '5' }))
    expect(screen.getByText('5 vezes por semana, em qualquer dia.')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Salvar hábito' }))

    expect(await screen.findByRole('checkbox', { name: /Violão/ })).toHaveTextContent('0 de 5')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(calls('POST')).toEqual([
      { path: '/api/habits', body: { name: 'Violão', weeklyGoal: 5, color: 'teal', icon: null } },
    ])
    expect(toasts()[0]).toHaveAttribute('data-kind', 'success')
    expect(toasts()[0]).toHaveTextContent('“Violão” criado.')
  })

  it('pergunta a imagem e usa a escolhida no hábito', async () => {
    const { calls } = fakeServer()
    const user = await openCalendar()

    await user.click(screen.getByRole('button', { name: 'Novo hábito' }))
    await user.type(screen.getByLabelText('Qual é o hábito?'), 'Tocar')
    const images = screen.getByRole('group', { name: 'Qual imagem combina com ele?' })
    expect(within(images).getByRole('radio', { name: 'Sem imagem' })).toBeChecked()
    await user.click(within(images).getByRole('radio', { name: 'Violão' }))
    expect(within(images).getByText('Violão.')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Salvar hábito' }))

    const row = await screen.findByRole('checkbox', { name: /Tocar/ })
    expect(row.querySelector('[data-icon="guitar"] svg')).toBeInTheDocument()
    expect(calls('POST')[0].body).toMatchObject({ name: 'Tocar', icon: 'guitar' })
  })

  it('ao editar, a imagem vem marcada e dá para voltar à inicial', async () => {
    const { calls } = fakeServer({ habits: [GYM] })
    const user = await openCalendar()

    await user.click(screen.getByRole('button', { name: 'Editar Academia' }))
    expect(screen.getByRole('radio', { name: 'Halter' })).toBeChecked()
    await user.click(screen.getByRole('radio', { name: 'Sem imagem' }))
    await user.click(screen.getByRole('button', { name: 'Salvar hábito' }))

    await waitFor(() => expect(within(habitRow(/Academia/)).getByText('A')).toBeInTheDocument())
    expect(calls('PATCH')[0].body).toMatchObject({ icon: null })
  })

  it('sem nenhum hábito, convida a cadastrar o primeiro', async () => {
    fakeServer()
    await openCalendar()

    expect(screen.getByText(/Nenhum hábito ainda/)).toBeVisible()
  })

  it('nome vazio: erro ao lado do campo e aviso vermelho, sem chamar a API', async () => {
    const { calls } = fakeServer()
    const user = await openCalendar()

    await user.click(screen.getByRole('button', { name: 'Novo hábito' }))
    await user.click(screen.getByRole('button', { name: 'Salvar hábito' }))

    const field = screen.getByLabelText('Qual é o hábito?')
    expect(field).toBeInvalid()
    expect(field).toHaveAccessibleDescription(`Informe o nome do hábito ${NAME_HELP}`)
    expect(toasts()[0]).toHaveAttribute('data-kind', 'error')
    expect(calls('POST')).toEqual([])
  })

  it('nome repetido: mostra o motivo da API e mantém o que foi digitado', async () => {
    const message = 'Você já tem um hábito com esse nome'
    fakeServer({ habits: [GYM], answers: { 'POST /api/habits': () => json(409, { message }) } })
    const user = await openCalendar()

    await user.click(screen.getByRole('button', { name: 'Novo hábito' }))
    await user.type(screen.getByLabelText('Qual é o hábito?'), 'Academia')
    await user.click(screen.getByRole('button', { name: 'Salvar hábito' }))

    const field = screen.getByLabelText('Qual é o hábito?')
    await waitFor(() => expect(field).toHaveAccessibleDescription(`${message} ${NAME_HELP}`))
    expect(field).toHaveValue('Academia')
    expect(screen.getByRole('button', { name: 'Salvar hábito' })).toBeEnabled()
    expect(toasts()[0]).toHaveAttribute('data-kind', 'error')
    expect(toasts()[0]).toHaveTextContent(message)
  })

  it('edita a meta de um hábito', async () => {
    const { calls } = fakeServer({ habits: [GYM], checks: { [GYM.id]: [TODAY] } })
    const user = await openCalendar()

    await user.click(screen.getByRole('button', { name: 'Editar Academia' }))
    expect(screen.getByLabelText('Qual é o hábito?')).toHaveValue('Academia')
    expect(screen.getByRole('radio', { name: '3' })).toBeChecked()
    await user.click(screen.getByRole('radio', { name: '1' }))
    await user.click(screen.getByRole('button', { name: 'Salvar hábito' }))

    await waitFor(() => expect(habitRow(/Academia/)).toHaveTextContent('1 de 1, meta batida'))
    expect(calls('PATCH')).toEqual([
      { path: `/api/habits/${GYM.id}`, body: { name: 'Academia', weeklyGoal: 1, color: 'blue', icon: 'dumbbell', today: TODAY } },
    ])
  })

  it('com mais de uma meta no passado, a janela não diz que todas as semanas tinham a última', async () => {
    fakeServer({ habits: [{ ...GYM, pastGoals: [{ to: '2026-11-21', weeklyGoal: 2 }] }] })
    const user = await openCalendar()

    await user.click(screen.getByRole('button', { name: 'Editar Academia' }))
    await user.click(screen.getByRole('radio', { name: '5' }))

    expect(
      screen.getByText('Vale desta semana em diante. As que já passaram ficam com a meta que tinham.'),
    ).toBeVisible()
  })

  it('a meta nova vale desta semana em diante: as semanas antigas ficam com a delas', async () => {
    fakeServer({ habits: [GYM], checks: { [GYM.id]: ['2026-12-14', '2026-12-16', '2026-12-18', '2026-12-21'] } })
    const user = await openCalendar()

    await user.click(screen.getByRole('button', { name: 'Editar Academia' }))
    expect(screen.queryByText(/desta semana em diante/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: '5' }))
    expect(
      screen.getByText('Vale desta semana em diante. As que já passaram continuam com 3 vezes.'),
    ).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Salvar hábito' }))

    await waitFor(() => expect(habitRow(/Academia/)).toHaveTextContent('1 de 5'))
    const weekOf = async (day: string) => {
      await user.click(dayButton(day))
      const text = within(screen.getByRole('dialog')).getByRole('checkbox', { name: /Academia/ }).textContent
      await user.click(within(screen.getByRole('dialog')).getAllByRole('button', { name: 'Fechar' })[0])
      return text
    }
    expect(await weekOf('18 de dezembro')).toContain('3 de 3 na semana')
    expect(await weekOf('21 de dezembro')).toContain('1 de 5 na semana')
  })

  it('num dia antigo, marcar completa a meta que valia na semana dele', async () => {
    fakeServer({
      habits: [{ ...GYM, weeklyGoal: 5, pastGoals: [{ to: '2026-12-19', weeklyGoal: 2 }] }],
      checks: { [GYM.id]: ['2026-12-14'] },
    })
    const user = await openCalendar()

    await user.click(dayButton('16 de dezembro'))
    await user.click(within(screen.getByRole('dialog')).getByRole('checkbox', { name: /Academia/ }))

    await waitFor(() => expect(toasts()[0]).toHaveTextContent('Meta da semana batida: 2 de 2.'))
  })

  it('num hábito criado nesta semana, mudar a meta é uma correção, e a janela não fala de semanas antigas', async () => {
    fakeServer({ habits: [GYM], createdAt: { [GYM.id]: '2026-12-22T12:00:00.000Z' } })
    const user = await openCalendar()

    await user.click(screen.getByRole('button', { name: 'Editar Academia' }))
    await user.click(screen.getByRole('radio', { name: '5' }))

    expect(screen.queryByText(/desta semana em diante/)).not.toBeInTheDocument()
  })

  it('excluir pede confirmação antes de apagar', async () => {
    const { calls } = fakeServer({ habits: [GYM, READING] })
    const user = await openCalendar()

    await user.click(screen.getByRole('button', { name: 'Editar Academia' }))
    await user.click(screen.getByRole('button', { name: 'Excluir hábito' }))
    expect(screen.getByText('Excluir “Academia” apaga também todos os dias marcados e justificados.')).toBeVisible()
    expect(calls('DELETE')).toEqual([])
    await user.click(screen.getByRole('button', { name: 'Excluir tudo' }))

    await waitFor(() => expect(screen.queryByRole('checkbox', { name: /Academia/ })).not.toBeInTheDocument())
    expect(habitRow(/Leitura/)).toBeVisible()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(calls('DELETE')).toEqual([{ path: `/api/habits/${GYM.id}`, body: undefined }])
    expect(toasts()[0]).toHaveTextContent('“Academia” excluído.')
  })
})

describe('Sequência de semanas', () => {
  /** Duas semanas na meta (29/11 a 12/12), uma sem nada e a passada, na meta de novo. */
  const DAYS = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-07', '2026-12-08', '2026-12-09']
  const CURRENT = ['2026-12-20', '2026-12-22']

  it('no painel, sobe quando a marca de hoje bate a meta, e desce ao desmarcar', async () => {
    fakeServer({ habits: [GYM], checks: { [GYM.id]: [...DAYS, '2026-12-14', '2026-12-15', '2026-12-16', ...CURRENT] } })
    const user = await openCalendar()
    expect(habitRow(/Academia/)).toHaveTextContent('3 semanas seguidas na meta')
    expect(habitRow(/Academia/)).not.toHaveTextContent('recorde')

    await user.click(habitRow(/Academia/))
    await waitFor(() => expect(habitRow(/Academia/)).toHaveTextContent('4 semanas seguidas na meta'))

    await user.click(habitRow(/Academia/))
    await waitFor(() => expect(habitRow(/Academia/)).toHaveTextContent('3 semanas seguidas na meta'))
  })

  it('depois de uma semana sem bater, mostra a de agora e o recorde', async () => {
    fakeServer({ habits: [GYM], checks: { [GYM.id]: [...DAYS, ...CURRENT, TODAY] } })
    await openCalendar()

    expect(habitRow(/Academia/)).toHaveTextContent('1 semana na meta, recorde: 2')
  })

  it('sem sequência, o painel não diz nada, e a visão do ano lembra o recorde', async () => {
    fakeServer({ habits: [GYM, READING], checks: { [GYM.id]: DAYS } })
    const user = await openCalendar()
    expect(habitRow(/Academia/)).not.toHaveTextContent('na meta')

    await user.click(screen.getByRole('link', { name: 'Visão do ano' }))

    expect(await screen.findByRole('article', { name: 'Academia' })).toHaveTextContent(
      'Recorde: 2 semanas seguidas na meta',
    )
    expect(screen.getByRole('article', { name: 'Leitura' })).not.toHaveTextContent('na meta')
  })

  it('uma semana justificada no meio não quebra, no painel e na visão do ano', async () => {
    const excuse: HabitExcuse = {
      id: 'e-1',
      habitId: GYM.id,
      reason: 'Gripe',
      from: '2026-12-13',
      to: '2026-12-19',
      swaps: [],
    }
    fakeServer({ habits: [GYM], checks: { [GYM.id]: [...DAYS, ...CURRENT, TODAY] }, excuses: [excuse] })
    const user = await openCalendar()
    expect(habitRow(/Academia/)).toHaveTextContent('3 semanas seguidas na meta')

    await user.click(screen.getByRole('link', { name: 'Visão do ano' }))
    expect(await screen.findByRole('article', { name: 'Academia' })).toHaveTextContent('3 semanas seguidas na meta')
  })

  it('num hábito arquivado, fica só o recorde', async () => {
    window.history.replaceState(null, '', '/ano')
    const archivedAt = '2026-12-26T12:00:00.000Z'
    fakeServer({ habits: [{ ...GYM, archivedAt }], checks: { [GYM.id]: [...CURRENT, TODAY] } })
    render(<App />)

    expect(await screen.findByRole('article', { name: 'Academia' })).toHaveTextContent('Recorde: 1 semana na meta')
  })
})

describe('Arquivar um hábito', () => {
  const ARCHIVED: Habit = { ...GYM, archivedAt: '2026-11-20T12:00:00.000Z' }
  const checks = { [GYM.id]: ['2026-12-09'] }
  const article = (name: string) => screen.findByRole('article', { name })

  it('sai do painel, do calendário e da lista do dia, e o aviso diz onde ele ficou', async () => {
    const { calls } = fakeServer({ habits: [GYM, READING], checks })
    const user = await openCalendar()

    await user.click(screen.getByRole('button', { name: 'Editar Academia' }))
    await user.click(screen.getByRole('button', { name: 'Arquivar' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(calls('PUT')).toEqual([{ path: `/api/habits/${GYM.id}/archive`, body: undefined }])
    expect(screen.queryByRole('checkbox', { name: /Academia/ })).not.toBeInTheDocument()
    expect(dayButton('9 de dezembro')).toHaveAccessibleName('9 de dezembro, quarta-feira. Nada marcado')
    await user.click(dayButton('9 de dezembro'))
    const list = within(screen.getByRole('dialog'))
    expect(list.getAllByRole('checkbox').map((row) => row.textContent)).toEqual([expect.stringContaining('Leitura')])
    expect(toasts()[0]).toHaveAttribute('data-kind', 'success')
    expect(toasts()[0]).toHaveTextContent('“Academia” arquivado.')
    expect(toasts()[0]).toHaveTextContent('continuam na Visão do ano')
  })

  it('se a API falhar, o hábito continua, e o aviso é vermelho', async () => {
    fakeServer({ habits: [GYM], answers: { [`PUT /api/habits/${GYM.id}/archive`]: () => json(500, {}) } })
    const user = await openCalendar()

    await user.click(screen.getByRole('button', { name: 'Editar Academia' }))
    await user.click(screen.getByRole('button', { name: 'Arquivar' }))

    await waitFor(() => expect(toasts()[0]).toHaveAttribute('data-kind', 'error'))
    expect(toasts()[0]).toHaveTextContent('Não foi possível arquivar o hábito.')
    expect(screen.getByRole('button', { name: 'Arquivar' })).toBeEnabled()
    await user.click(screen.getByRole('button', { name: 'Fechar' }))
    expect(habitRow(/Academia/)).toBeVisible()
  })

  it('ao excluir, a confirmação lembra que dá para arquivar', async () => {
    fakeServer({ habits: [GYM] })
    const user = await openCalendar()

    await user.click(screen.getByRole('button', { name: 'Editar Academia' }))
    await user.click(screen.getByRole('button', { name: 'Excluir hábito' }))

    expect(screen.getByText('Para só parar de acompanhar, arquive: os dias ficam guardados.')).toBeVisible()
  })

  it('com todos arquivados, o painel diz onde eles estão', async () => {
    fakeServer({ habits: [ARCHIVED] })
    await openCalendar()

    expect(screen.getByText(/Seus hábitos estão arquivados. Reative um na Visão do ano/)).toBeVisible()
  })

  it('na visão do ano, o arquivado fica no fim e volta ao calendário com os dias que tinha', async () => {
    const { calls } = fakeServer({ habits: [ARCHIVED, READING], checks })
    const user = await openCalendar()
    await user.click(screen.getByRole('link', { name: 'Visão do ano' }))

    expect(await article('Academia')).toHaveTextContent('Arquivado em 20 de novembro de 2026')
    expect(await article('Leitura')).not.toHaveTextContent('Arquivado')
    expect(screen.getAllByRole('article').map((item) => item.querySelector('h2')?.textContent)).toEqual([
      'Leitura',
      'Academia',
    ])
    await user.click(screen.getByRole('button', { name: 'Reativar Academia' }))

    await waitFor(() => expect(screen.queryByText(/^Arquivado em/)).not.toBeInTheDocument())
    expect(calls('DELETE')).toEqual([{ path: `/api/habits/${GYM.id}/archive`, body: undefined }])
    expect(toasts()[0]).toHaveTextContent('“Academia” reativado, com os dias que já tinha.')
    await user.click(screen.getByRole('link', { name: 'Voltar ao mês' }))
    expect(await screen.findByRole('checkbox', { name: /Academia/ })).toBeVisible()
    await waitFor(() => expect(dayButton('9 de dezembro')).toHaveAccessibleName(/Feito: Academia$/))
  })

  it('se a reativação falhar, o botão volta, e o aviso é vermelho', async () => {
    window.history.replaceState(null, '', '/ano')
    fakeServer({
      habits: [ARCHIVED],
      answers: { [`DELETE /api/habits/${GYM.id}/archive`]: () => json(500, {}) },
    })
    const user = userEvent.setup()
    render(<App />)

    await user.click(await screen.findByRole('button', { name: 'Reativar Academia' }))

    await waitFor(() => expect(toasts()[0]).toHaveTextContent('Não foi possível reativar o hábito.'))
    expect(toasts()[0]).toHaveAttribute('data-kind', 'error')
    expect(screen.getByRole('button', { name: 'Reativar Academia' })).toBeEnabled()
  })

  it('criar outro com o mesmo nome oferece reativar o arquivado', async () => {
    const { calls } = fakeServer({ habits: [ARCHIVED, READING], checks })
    const user = await openCalendar()

    await user.click(screen.getByRole('button', { name: 'Novo hábito' }))
    const field = screen.getByLabelText('Qual é o hábito?')
    await user.type(field, 'academi')
    expect(screen.queryByRole('button', { name: 'Reativar hábito' })).not.toBeInTheDocument()
    await user.type(field, 'a')
    expect(field).toHaveAccessibleDescription(/“Academia” está arquivado, com os dias que você já marcou/)
    await user.click(screen.getByRole('button', { name: 'Reativar hábito' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(habitRow(/Academia/)).toHaveTextContent('1 vez em dezembro')
    expect(dayButton('9 de dezembro')).toHaveAccessibleName(/Feito: Academia$/)
    expect(calls('POST')).toEqual([])
  })

  it('não entra nas opções de troca, e a troca antiga por ele mantém o nome', async () => {
    const swaps = [{ date: TODAY, activity: 'Academia', otherHabitId: GYM.id }]
    const excuse: HabitExcuse = { id: 'e-1', habitId: READING.id, reason: 'Luz', from: TODAY, to: TODAY, swaps }
    fakeServer({ habits: [{ ...ARCHIVED, name: 'Musculação' }, READING], excuses: [excuse] })
    const user = await openCalendar()

    await user.click(screen.getByRole('button', { name: /^Trocado por Musculação/ }))

    expect(screen.queryByRole('group', { name: 'Foi outro hábito seu?' })).not.toBeInTheDocument()
  })
})

describe('Incentivo ao editar um hábito', () => {
  /** Os `count` primeiros dias de dezembro. Com 3 por semana, a meta do mês é 13. */
  const december = (count: number) =>
    Array.from({ length: count }, (_, index) => `2026-12-${String(index + 1).padStart(2, '0')}`)
  const cheer = () => screen.getByRole('region', { name: /, Ana!$/ })

  async function openEdit(server: Parameters<typeof fakeServer>[0], name = 'Editar Academia') {
    fakeServer(server)
    const user = await openCalendar()
    await user.click(screen.getByRole('button', { name }))
    return user
  }

  it.each([
    [3, '23%', 'Vamos lá, Ana!', /repetição por repetição/, 'Ainda dá para fechar dezembro com 9.'],
    [7, '53%', 'Bom ritmo, Ana!', /Aquecimento feito/, 'Faltam 6 para a meta de dezembro.'],
    [9, '69%', 'Agora é com tudo, Ana!', /última série/, 'Faltam 4 para os 100%, e dezembro ainda tem 6 dias. Dá tempo!'],
    [12, '92%', 'Quase lá, Ana!', /repetição final/, 'Falta 1 para os 100%, e dezembro ainda tem 6 dias. Dá tempo!'],
    [13, '100%', 'Meta do mês batida, Ana!', /Treino do mês completo/, 'Os 100% de dezembro são seus.'],
  ])('com %i de 13 (%s), diz "%s"', async (count, percent, greeting, phrase, closing) => {
    await openEdit({ habits: [GYM], checks: { [GYM.id]: december(count) } })

    expect(within(cheer()).getByRole('heading', { name: greeting })).toBeVisible()
    expect(cheer()).toHaveTextContent(`${count} de 13 vezes em dezembro ${percent}`)
    expect(cheer()).toHaveTextContent(phrase)
    expect(cheer()).toHaveTextContent(closing)
    expect(cheer().querySelectorAll('[data-on="true"]')).toHaveLength(count)
  })

  it('abre com a saudação à vista: o foco só vai para o nome num hábito novo', async () => {
    const user = await openEdit({ habits: [GYM] })
    // No celular, o foco no nome rolava a janela e subia o teclado por cima da saudação.
    expect(screen.getByLabelText('Qual é o hábito?')).not.toHaveFocus()

    await user.click(screen.getByRole('button', { name: 'Fechar' }))
    await user.click(screen.getByRole('button', { name: 'Novo hábito' }))
    expect(screen.getByLabelText('Qual é o hábito?')).toHaveFocus()
  })

  it('no primeiro mês, a meta conta do dia em que o hábito começou', async () => {
    // Cadastrado no dia 22, mas com uma marca do dia 20: começou no dia 20.
    await openEdit({
      habits: [{ ...GYM, weeklyGoal: 7 }],
      createdAt: { [GYM.id]: '2026-12-22T12:00:00.000Z' },
      checks: { [GYM.id]: ['2026-12-20', '2026-12-22', '2026-12-23'] },
    })

    expect(cheer()).toHaveTextContent('3 de 12 vezes em dezembro, desde o dia 20')
  })

  it('quem começou há dois dias, com 3 por semana, ainda não bateu a meta do mês', async () => {
    vi.setSystemTime(new Date(2026, 11, 29, 12))
    await openEdit({
      habits: [GYM],
      createdAt: { [GYM.id]: '2026-12-29T12:00:00.000Z' },
      checks: { [GYM.id]: ['2026-12-28', '2026-12-29'] },
    })

    expect(cheer()).toHaveTextContent('2 de 3 vezes em dezembro, desde o dia 28 66%')
    expect(cheer()).toHaveTextContent('Falta 1 para os 100%, e dezembro ainda tem 2 dias. Dá tempo!')
  })

  it('com marcas de meses anteriores ao cadastro, vale o mês inteiro', async () => {
    await openEdit({
      habits: [GYM],
      createdAt: { [GYM.id]: '2026-12-22T12:00:00.000Z' },
      checks: { [GYM.id]: ['2026-11-30', '2026-12-23'] },
    })

    expect(cheer()).toHaveTextContent('1 de 13 vezes em dezembro 7%')
  })

  it('hábito criado agora: a meta conta de hoje', async () => {
    const user = await openEdit({}, 'Novo hábito')
    // Num hábito novo ainda não há o que contar.
    expect(screen.queryByRole('region', { name: /, Ana!$/ })).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Qual é o hábito?'), 'Violão')
    await user.click(screen.getByRole('radio', { name: '7' }))
    await user.click(screen.getByRole('button', { name: 'Salvar hábito' }))

    await user.click(await screen.findByRole('button', { name: 'Editar Violão' }))
    expect(cheer()).toHaveTextContent('0 de 6 vezes em dezembro, desde o dia 26')
    expect(cheer()).toHaveTextContent('Todo hábito começa pequeno.')
  })

  it('acompanha a meta e a imagem escolhidas na janela', async () => {
    const user = await openEdit({ habits: [GYM], checks: { [GYM.id]: december(9) } })

    // Até o dia 19, a meta continua 3 por semana; só os outros 12 dias contam com a nova.
    await user.click(screen.getByRole('radio', { name: '2' }))
    expect(cheer()).toHaveTextContent('9 de 12 vezes em dezembro 75%')
    await user.click(screen.getByRole('radio', { name: '1' }))
    expect(cheer()).toHaveTextContent('9 de 10 vezes em dezembro 90%')
    await user.click(screen.getByRole('radio', { name: 'Leitura' }))
    expect(cheer()).toHaveTextContent('São as últimas páginas.')
  })

  it('fala do mês de hoje, mesmo com o calendário em outro mês', async () => {
    fakeServer({ habits: [GYM], checks: { [GYM.id]: ['2026-10-06', ...december(7)] } })
    const user = await openCalendar()
    await user.click(screen.getByRole('button', { name: 'Mês anterior' }))
    await user.click(screen.getByRole('button', { name: 'Mês anterior' }))
    await waitFor(() => expect(dayButton('6 de outubro')).toBeEnabled())

    await user.click(screen.getByRole('button', { name: 'Editar Academia' }))
    expect(cheer()).toHaveTextContent('7 de 13 vezes em dezembro')
  })
})

describe('Justificativas', () => {
  const MUAY_THAI: Habit = { ...GYM, id: 'h-muay', name: 'Muay thai', weeklyGoal: 5 }
  /** 15 treinos em dezembro, dois deles na semana de 27 de dezembro a 2 de janeiro. */
  const TRAINED = [...Array.from({ length: 13 }, (_, index) => `2026-12-${String(index + 1).padStart(2, '0')}`), '2026-12-27', '2026-12-29']
  const REASON = 'O professor suspendeu os treinos'
  const SUSPENDED: HabitExcuse = {
    id: 'e-1',
    habitId: MUAY_THAI.id,
    reason: REASON,
    from: '2026-12-30',
    to: '2027-01-05',
    swaps: [],
  }
  const server = (rest: Parameters<typeof fakeServer>[0] = {}) =>
    fakeServer({ habits: [MUAY_THAI], checks: { [MUAY_THAI.id]: TRAINED }, ...rest })
  const justify = (name = 'Justificar Muay thai') => screen.getByRole('button', { name })
  const dialog = () => screen.getByRole('dialog')
  // O campo de data do jsdom só aceita o valor inteiro, não tecla a tecla.
  const setDay = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
  const save = () => screen.getByRole('button', { name: 'Salvar justificativa' })
  /** A janela que pergunta pela troca, aberta logo depois de justificar. */
  const swapDialog = () => screen.findByRole('dialog', { name: 'Trocou por algo?' })
  const nothing = () => screen.getByRole('button', { name: 'Não troquei por nada' })

  beforeEach(() => {
    vi.setSystemTime(new Date(2026, 11, 30, 12))
  })

  it('treino suspenso até 5 de janeiro: a meta da semana fica mantida, e o contador aparece', async () => {
    const { calls } = server()
    const user = await openCalendar()
    expect(habitRow(/^Muay thai/)).toHaveTextContent('2 de 5')
    expect(habitRow(/^Muay thai/)).not.toHaveTextContent('justificado')

    await user.click(justify())
    expect(screen.getByLabelText('O que aconteceu?')).toHaveFocus()
    expect(screen.getByLabelText('Primeiro dia')).toHaveValue('2026-12-30')
    await user.type(screen.getByLabelText('O que aconteceu?'), ` ${REASON} `)
    setDay('Último dia', '2027-01-05')
    expect(dialog()).toHaveTextContent('7 dias: 30 de dezembro a 5 de janeiro.')
    await user.click(save())
    expect(await swapDialog()).toBeVisible()
    await user.click(nothing())

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(calls('POST')).toEqual([
      { path: `/api/habits/${MUAY_THAI.id}/excuses`, body: { reason: REASON, from: '2026-12-30', to: '2027-01-05' } },
    ])
    // As vezes feitas não mudam: a justificativa cobre a meta, sem contar como treino.
    const row = habitRow(/^Muay thai/)
    expect(row).toHaveTextContent('2 de 5, meta mantida')
    expect(row).toHaveTextContent('15 vezes em dezembro')
    expect(row).toHaveTextContent('2 dias justificados')
    expect(row).toHaveAttribute('aria-checked', 'false')
    expect(row.querySelectorAll('[data-on="true"]')).toHaveLength(2)
    expect(row.querySelectorAll('[data-excused="true"]')).toHaveLength(3)
    expect(justify('Justificado Muay thai')).toBeVisible()
    expect(toasts()[0]).toHaveTextContent('“Muay thai” justificado: 30 de dezembro a 5 de janeiro.')
    expect(toasts()[0]).toHaveAttribute('data-kind', 'success')
  })

  it('no calendário, o dia mostra a pausa, também nos que ainda não chegaram', async () => {
    server({ excuses: [SUSPENDED] })
    await openCalendar()

    expect(dayButton('30 de dezembro')).toHaveAccessibleName('30 de dezembro, quarta-feira. Justificado: Muay thai')
    expect(within(dayButton('30 de dezembro')).getByTestId('justificado')).toBeInTheDocument()
    expect(within(dayButton('30 de dezembro')).queryByTestId('feito')).not.toBeInTheDocument()
    expect(within(dayButton('31 de dezembro')).getByTestId('justificado')).toBeInTheDocument()
    expect(dayButton('31 de dezembro')).toBeDisabled()
    expect(within(dayButton('29 de dezembro')).queryByTestId('justificado')).not.toBeInTheDocument()
  })

  it('se a semana ainda precisa de mais, diz quantas foram cobertas', async () => {
    server({ excuses: [{ ...SUSPENDED, to: '2026-12-30' }] })
    await openCalendar()

    expect(habitRow(/^Muay thai/)).toHaveTextContent('2 de 5, mais 1 justificada')
    expect(habitRow(/^Muay thai/)).toHaveTextContent('1 dia justificado')
  })

  it('treinou mesmo assim: o dia conta como feito, e não como justificado', async () => {
    server({ excuses: [SUSPENDED] })
    const user = await openCalendar()

    await user.click(habitRow(/^Muay thai/))

    await waitFor(() => expect(habitRow(/^Muay thai/)).toHaveTextContent('3 de 5, meta mantida'))
    expect(habitRow(/^Muay thai/)).toHaveTextContent('16 vezes em dezembro')
    expect(habitRow(/^Muay thai/)).toHaveTextContent('1 dia justificado')
    expect(dayButton('30 de dezembro')).toHaveAccessibleName(/Feito: Muay thai$/)
  })

  it('ao trocar de mês, só mostra a pausa depois de saber o que foi feito', async () => {
    const day = '2026-11-10'
    const api = server({
      excuses: [{ ...SUSPENDED, from: day, to: '2026-11-11' }],
    })
    const user = await openCalendar()
    const { answer, release } = heldResponse()
    api.state.answers = { 'GET /api/habits/history': answer }

    await user.click(screen.getByRole('button', { name: 'Mês anterior' }))
    // O dia 10 foi feito em outro aparelho: antes da resposta, passaria por justificado.
    expect(within(dayButton('10 de novembro')).queryByTestId('justificado')).not.toBeInTheDocument()

    await act(async () => release(json(200, [{ ...MUAY_THAI, createdAt: '2026-03-03T12:00:00.000Z', days: [day] }])))
    await waitFor(() => expect(within(dayButton('11 de novembro')).getByTestId('justificado')).toBeInTheDocument())
    expect(dayButton('10 de novembro')).toHaveAccessibleName(/Feito: Muay thai$/)
  })

  it('a justificativa de um hábito não vale para outro', async () => {
    server({ habits: [MUAY_THAI, READING], excuses: [SUSPENDED] })
    await openCalendar()

    expect(habitRow(/^Leitura/)).not.toHaveTextContent('justificad')
    expect(justify('Justificar Leitura')).toBeVisible()
  })

  it('a lista do dia mostra o motivo e deixa justificar um dia que passou', async () => {
    server({ excuses: [{ ...SUSPENDED, from: '2026-12-21', to: '2026-12-22' }] })
    const user = await openCalendar()
    await user.click(dayButton('21 de dezembro'))
    expect(within(dialog()).getByRole('checkbox')).toHaveTextContent(`Justificado: ${REASON}`)
    await user.click(within(dialog()).getAllByRole('button', { name: 'Fechar' })[0])

    await user.click(dayButton('23 de dezembro'))
    await user.click(within(dialog()).getByRole('button', { name: 'Justificar Muay thai' }))
    // A janela abre por cima da lista, que continua aberta atrás.
    const [list, excuse] = screen.getAllByRole('dialog')
    expect(within(excuse).getByLabelText('Primeiro dia')).toHaveValue('2026-12-23')
    await user.type(within(excuse).getByLabelText('O que aconteceu?'), 'Faltou luz')
    await user.click(save())
    await swapDialog()
    await user.click(nothing())

    await waitFor(() => expect(screen.getAllByRole('dialog')).toEqual([list]))
    expect(within(list).getByRole('checkbox')).toHaveTextContent('Justificado: Faltou luz')
  })

  it('dia feito não oferece justificar', async () => {
    server()
    const user = await openCalendar()
    await user.click(dayButton('29 de dezembro'))

    expect(within(dialog()).queryByRole('button', { name: /^Justificar/ })).not.toBeInTheDocument()
  })

  it('com hoje já feito, começa por amanhã', async () => {
    server({ checks: { [MUAY_THAI.id]: ['2026-12-30'] } })
    const user = await openCalendar()

    await user.click(justify())
    expect(screen.getByLabelText('Primeiro dia')).toHaveValue('2026-12-31')
  })

  it('muda a justificativa: o treino voltou antes', async () => {
    const { calls } = server({ excuses: [SUSPENDED] })
    const user = await openCalendar()

    await user.click(justify('Justificado Muay thai'))
    expect(screen.getByLabelText('O que aconteceu?')).toHaveValue(REASON)
    setDay('Último dia', '2026-12-30')
    await user.click(save())

    await waitFor(() => expect(habitRow(/^Muay thai/)).toHaveTextContent('1 dia justificado'))
    expect(calls('PUT')).toEqual([
      { path: `/api/habits/${MUAY_THAI.id}/excuses/e-1`, body: { reason: REASON, from: '2026-12-30', to: '2026-12-30' } },
    ])
  })

  it('excluir pede confirmação, e a meta volta a contar os dias', async () => {
    const { calls } = server({ excuses: [SUSPENDED] })
    const user = await openCalendar()
    await user.click(justify('Justificado Muay thai'))

    await user.click(screen.getByRole('button', { name: 'Excluir justificativa' }))
    expect(calls('DELETE')).toEqual([])
    await user.click(screen.getByRole('button', { name: 'Excluir' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(calls('DELETE').map(({ path }) => path)).toEqual([`/api/habits/${MUAY_THAI.id}/excuses/e-1`])
    expect(habitRow(/^Muay thai/)).not.toHaveTextContent('justificad')
    expect(toasts()[0]).toHaveTextContent('Justificativa de “Muay thai” excluída.')
  })

  it('mostra as outras do hábito, abre uma delas e começa uma nova para outros dias', async () => {
    const later = { ...SUSPENDED, id: 'e-2', reason: 'Viagem', from: '2027-01-20', to: '2027-01-22' }
    server({ excuses: [SUSPENDED, later] })
    const user = await openCalendar()
    await user.click(justify('Justificado Muay thai'))

    await user.click(within(dialog()).getByRole('button', { name: /^20 a 22 de janeiro/ }))
    expect(screen.getByLabelText('O que aconteceu?')).toHaveValue('Viagem')
    expect(within(dialog()).getByRole('button', { name: /^30 de dezembro a 5 de janeiro/ })).toHaveTextContent(REASON)

    await user.click(within(dialog()).getByRole('button', { name: 'Justificar outros dias' }))
    expect(screen.getByLabelText('O que aconteceu?')).toHaveValue('')
    expect(screen.getByLabelText('Primeiro dia')).toHaveValue('2027-01-23')
    expect(screen.queryByRole('button', { name: 'Excluir justificativa' })).not.toBeInTheDocument()
  })

  it.each([
    ['sem motivo', '', '2026-12-30', 'O que aconteceu?', 'Diga o que aconteceu'],
    ['sem o último dia', 'Chuva', '', 'Último dia', 'Informe o primeiro e o último dia'],
    ['dias trocados', 'Chuva', '2026-12-29', 'Último dia', 'O último dia não pode ser antes do primeiro'],
  ])('%s: erro ao lado do campo e aviso vermelho, sem chamar a API', async (_, reason, to, field, message) => {
    const { calls } = server()
    const user = await openCalendar()
    await user.click(justify())
    if (reason) await user.type(screen.getByLabelText('O que aconteceu?'), reason)
    setDay('Último dia', to)
    await user.click(save())

    expect(screen.getByLabelText(field)).toBeInvalid()
    expect(screen.getByLabelText(field)).toHaveAccessibleDescription(new RegExp(`^${message}`))
    expect(toasts()[0]).toHaveAttribute('data-kind', 'error')
    expect(toasts()[0]).toHaveTextContent(message)
    expect(calls('POST')).toEqual([])
  })

  it('dias que já têm justificativa: mostra o motivo da API e mantém o que foi digitado', async () => {
    const message = 'Este hábito já tem uma justificativa em 31/12/2026. Mude aquela ou escolha outros dias.'
    server({ answers: { [`POST /api/habits/${MUAY_THAI.id}/excuses`]: () => json(409, { message }) } })
    const user = await openCalendar()
    await user.click(justify())
    await user.type(screen.getByLabelText('O que aconteceu?'), 'Chuva')
    await user.click(save())

    await waitFor(() => expect(screen.getByLabelText('Último dia')).toHaveAccessibleDescription(new RegExp(message)))
    expect(screen.getByLabelText('O que aconteceu?')).toHaveValue('Chuva')
    expect(habitRow(/^Muay thai/)).not.toHaveTextContent('justificad')
  })

  describe('Troca por outra atividade', () => {
    const GYM_TOO: Habit = { ...GYM, id: 'h-extra', name: 'Musculação' }
    const swapButton = () => screen.getByRole('button', { name: /^Troc(ou|ado) por .*Muay thai$/ })
    const saveSwap = () => screen.getByRole('button', { name: 'Salvar troca' })
    const text = () => screen.getByRole('textbox')
    const swapped = (activity: string, date = '2026-12-30', otherHabitId: string | null = null): HabitExcuse => ({
      ...SUSPENDED,
      swaps: [{ date, activity, otherHabitId }],
    })
    const closed = () => waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    it('ao justificar, pergunta pela troca e sugere atividades do mesmo tipo', async () => {
      const { calls } = server()
      const user = await openCalendar()
      await user.click(justify())
      await user.type(screen.getByLabelText('O que aconteceu?'), REASON)
      setDay('Último dia', '2027-01-05')
      await user.click(save())

      const window = await swapDialog()
      // Dos sete dias, só hoje já chegou: não há o que escolher.
      expect(window).toHaveTextContent('Muay thai não deu para fazer em 30 de dezembro.')
      expect(within(window).queryByRole('checkbox')).not.toBeInTheDocument()
      expect(within(window).getByLabelText('Corrida no parque')).toBeInTheDocument()
      await user.click(within(window).getByLabelText('Academia'))
      await user.click(saveSwap())
      await closed()

      expect(calls('PUT')).toEqual([
        {
          path: `/api/habits/${MUAY_THAI.id}/excuses/e-1/swaps`,
          body: { dates: ['2026-12-30'], activity: 'Academia' },
        },
      ])
      // Cobre a meta com o nome da troca, e as vezes feitas não sobem.
      const row = habitRow(/^Muay thai/)
      expect(row).toHaveTextContent('2 de 5, meta mantida')
      expect(row).toHaveTextContent('15 vezes em dezembro')
      expect(row).toHaveTextContent('2 dias justificados')
      expect(row).toHaveTextContent('1 troca')
      expect(row).toHaveAttribute('aria-checked', 'false')
      expect(swapButton()).toHaveTextContent('Trocado por Academia')
      const [, toast] = toasts()
      expect(toast).toHaveTextContent('“Muay thai” trocado por “Academia” em 30 de dezembro.')
      expect(toast).toHaveAttribute('data-kind', 'success')
    })

    it('no calendário, o dia trocado tem sinal próprio e diz pelo quê', async () => {
      server({ excuses: [swapped('Pular corda')] })
      await openCalendar()

      expect(dayButton('30 de dezembro')).toHaveAccessibleName(
        '30 de dezembro, quarta-feira. Trocado: Muay thai por Pular corda',
      )
      expect(within(dayButton('30 de dezembro')).getByTestId('trocado')).toBeInTheDocument()
      expect(within(dayButton('30 de dezembro')).queryByTestId('justificado')).not.toBeInTheDocument()
      expect(within(dayButton('31 de dezembro')).getByTestId('justificado')).toBeInTheDocument()
    })

    it('por outro hábito da pessoa: ele também fica feito no dia', async () => {
      const { calls } = server({ habits: [MUAY_THAI, READING, GYM_TOO], excuses: [SUSPENDED] })
      const user = await openCalendar()
      await user.click(swapButton())

      // O hábito do mesmo assunto vem na frente da Leitura.
      const mine = screen.getByRole('group', { name: 'Foi outro hábito seu?' })
      const [first, second] = within(mine).getAllByRole('radio')
      expect(first).toHaveAccessibleName('Musculação')
      expect(second).toHaveAccessibleName('Leitura')
      expect(mine).toHaveAccessibleDescription('Ele também fica marcado como feito no dia.')
      await user.click(within(mine).getByLabelText('Musculação'))
      await user.click(saveSwap())
      await closed()

      expect(calls('PUT')[0].body).toEqual({ dates: ['2026-12-30'], otherHabitId: GYM_TOO.id })
      expect(habitRow(/^Musculação/)).toBeChecked()
      expect(habitRow(/^Musculação/)).toHaveTextContent('1 vez em dezembro')
      expect(habitRow(/^Muay thai/)).not.toBeChecked()
      expect(swapButton()).toHaveTextContent('Trocado por Musculação')
      expect(toasts()[0]).toHaveTextContent('“Musculação” também foi marcado como feito.')
    })

    it('o que a pessoa escreve vale no lugar da sugestão que ela tinha escolhido', async () => {
      const { calls } = server({ excuses: [SUSPENDED] })
      const user = await openCalendar()
      await user.click(swapButton())

      await user.click(screen.getByLabelText('Natação'))
      await user.type(text(), ' Jogo de futebol ')
      expect(screen.getByLabelText('Natação')).not.toBeChecked()
      await user.click(saveSwap())
      await closed()

      expect(calls('PUT')[0].body).toEqual({ dates: ['2026-12-30'], activity: 'Jogo de futebol' })
    })

    it.each([
      ['uma sugestão', swapped('Natação'), () => screen.getByLabelText('Natação')],
      ['um hábito', swapped('Nome antigo', '2026-12-30', GYM_TOO.id), () => screen.getByLabelText('Musculação')],
    ])('ao abrir de novo, %s vem escolhida', async (_, excuse, option) => {
      server({ habits: [MUAY_THAI, GYM_TOO], excuses: [excuse] })
      const user = await openCalendar()
      await user.click(swapButton())

      expect(option()).toBeChecked()
      expect(text()).toHaveValue('')
    })

    it('ao abrir de novo, o que foi escrito volta para o campo', async () => {
      server({ excuses: [swapped('Jogo de futebol')] })
      const user = await openCalendar()
      await user.click(swapButton())

      expect(text()).toHaveValue('Jogo de futebol')
      expect(screen.queryByRole('radio', { checked: true })).not.toBeInTheDocument()
    })

    it('vários dias que já passaram: marca todos de uma vez, menos os feitos', async () => {
      // Dia 29 foi feito: não entra na lista.
      const { calls } = server({ excuses: [{ ...SUSPENDED, from: '2026-12-27' }], checks: { [MUAY_THAI.id]: ['2026-12-29'] } })
      const user = await openCalendar()
      await user.click(swapButton())

      const days = screen.getAllByRole('checkbox', { name: /^\d\d\/12$/ })
      expect(days.map((day) => day.closest('label')?.textContent)).toEqual(['27/12', '28/12', '30/12'])
      expect(days.map((day) => (day as HTMLInputElement).checked)).toEqual([false, false, true])
      await user.click(days[0])
      await user.click(screen.getByLabelText('Caminhada'))
      await user.click(saveSwap())
      await closed()

      expect(calls('PUT')[0].body).toEqual({ dates: ['2026-12-27', '2026-12-30'], activity: 'Caminhada' })
      expect(habitRow(/^Muay thai/)).toHaveTextContent('2 trocas')
      expect(toasts()[0]).toHaveTextContent('“Muay thai” trocado por “Caminhada” em 2 dias.')
    })

    it('a lista do dia deixa responder depois, no dia que passou', async () => {
      const { calls } = server({ excuses: [{ ...SUSPENDED, from: '2026-12-21', to: '2026-12-21' }] })
      const user = await openCalendar()
      await user.click(dayButton('21 de dezembro'))
      const list = dialog()
      await user.click(within(list).getByRole('button', { name: /^Trocou por algo/ }))
      await user.click(screen.getByLabelText('Bicicleta'))
      await user.click(saveSwap())

      await waitFor(() => expect(screen.getAllByRole('dialog')).toEqual([list]))
      expect(within(list).getByRole('button', { name: /^Trocado por Bicicleta/ })).toBeVisible()
      expect(calls('PUT')[0].body).toEqual({ dates: ['2026-12-21'], activity: 'Bicicleta' })
    })

    it('"Não troquei por nada" desfaz a troca, e a justificativa continua', async () => {
      const { calls } = server({ habits: [MUAY_THAI, GYM_TOO], excuses: [swapped('Musculação', '2026-12-30', GYM_TOO.id)], checks: { [GYM_TOO.id]: ['2026-12-30'] } })
      const user = await openCalendar()
      await user.click(swapButton())
      await user.click(nothing())
      await closed()

      expect(calls('PUT')[0].body).toEqual({ dates: ['2026-12-30'] })
      expect(swapButton()).toHaveTextContent('Trocou por algo?')
      expect(habitRow(/^Muay thai/)).toHaveTextContent('2 dias justificados')
      expect(habitRow(/^Muay thai/)).not.toHaveTextContent('troca')
      // O outro hábito pode ter sido feito de todo jeito: quem desmarca é a pessoa.
      expect(habitRow(/^Musculação/)).toBeChecked()
      expect(toasts()[0]).toHaveTextContent('O outro hábito continua marcado. Se não fez, desmarque-o no dia.')
    })

    it('sem troca salva, "Não troquei por nada" só fecha', async () => {
      const { calls } = server({ excuses: [SUSPENDED] })
      const user = await openCalendar()
      await user.click(swapButton())
      await user.click(nothing())
      await closed()

      expect(calls('PUT')).toEqual([])
    })

    it('só com dias que ainda não chegaram, não pergunta', async () => {
      server()
      const user = await openCalendar()
      await user.click(justify())
      await user.type(screen.getByLabelText('O que aconteceu?'), 'Viagem')
      setDay('Primeiro dia', '2027-01-02')
      setDay('Último dia', '2027-01-03')
      await user.click(save())
      await closed()

      expect(screen.queryByRole('button', { name: /^Trocou por algo/ })).not.toBeInTheDocument()
    })

    it('mudar uma justificativa não pergunta de novo', async () => {
      server({ excuses: [SUSPENDED] })
      const user = await openCalendar()
      await user.click(justify('Justificado Muay thai'))
      setDay('Último dia', '2027-01-03')
      await user.click(save())
      await closed()
    })

    it('janela fechada antes de salvar: a pergunta não aparece fora de hora', async () => {
      const { answer, release } = heldResponse()
      server({ answers: { [`POST /api/habits/${MUAY_THAI.id}/excuses`]: answer } })
      const user = await openCalendar()
      await user.click(justify())
      await user.type(screen.getByLabelText('O que aconteceu?'), REASON)
      await user.click(save())
      await user.click(screen.getByRole('button', { name: 'Fechar' }))
      await act(async () => release(json(201, { ...SUSPENDED, to: '2026-12-30' })))
      await waitFor(() => expect(justify('Justificado Muay thai')).toBeVisible())

      await user.click(justify('Justificado Muay thai'))
      await user.click(screen.getByRole('button', { name: 'Fechar' }))
      await closed()
    })

    it('treinou mesmo assim: a troca some da conta e o botão também', async () => {
      server({ excuses: [swapped('Natação')] })
      const user = await openCalendar()
      await user.click(habitRow(/^Muay thai/))

      await waitFor(() => expect(habitRow(/^Muay thai/)).toBeChecked())
      expect(habitRow(/^Muay thai/)).not.toHaveTextContent('troca')
      expect(screen.queryByRole('button', { name: /^Trocado por/ })).not.toBeInTheDocument()
    })

    it.each([
      ['sem escolher nada', false, 'Escolha uma opção ou escreva o que você fez', () => text()],
      ['sem nenhum dia', true, 'Escolha pelo menos um dia', () => screen.getByLabelText('30/12')],
    ])('%s: erro ao lado do campo e aviso vermelho, sem chamar a API', async (_, unpickDay, message, field) => {
      const { calls } = server({ excuses: [{ ...SUSPENDED, from: '2026-12-28' }] })
      const user = await openCalendar()
      await user.click(swapButton())
      if (unpickDay) await user.click(screen.getByLabelText('30/12'))
      await user.click(saveSwap())

      expect(field()).toHaveAccessibleDescription(new RegExp(`^${message}`))
      expect(toasts()[0]).toHaveAttribute('data-kind', 'error')
      expect(toasts()[0]).toHaveTextContent(message)
      expect(calls('PUT')).toEqual([])
    })

    it('se a API recusar, mostra o motivo e mantém a escolha', async () => {
      const message = 'Só dá para trocar um dia desta justificativa'
      server({
        excuses: [SUSPENDED],
        answers: { [`PUT /api/habits/${MUAY_THAI.id}/excuses/e-1/swaps`]: () => json(400, { message }) },
      })
      const user = await openCalendar()
      await user.click(swapButton())
      await user.click(screen.getByLabelText('Natação'))
      await user.click(saveSwap())

      await waitFor(() => expect(text()).toHaveAccessibleDescription(new RegExp(message)))
      expect(screen.getByLabelText('Natação')).toBeChecked()
      expect(habitRow(/^Muay thai/)).not.toHaveTextContent('troca')
    })
  })

  describe('no incentivo do mês', () => {
    const cheer = () => screen.getByRole('region', { name: /, Ana!$/ })
    const edit = async () => {
      const user = await openCalendar()
      await user.click(screen.getByRole('button', { name: 'Editar Muay thai' }))
      return user
    }

    it('hoje justificado: não cobra nem promete, e a parte coberta conta na porcentagem', async () => {
      server({ excuses: [SUSPENDED] })
      await edit()

      expect(within(cheer()).getByRole('heading', { name: 'Pausa justificada, Ana!' })).toBeVisible()
      expect(cheer()).toHaveTextContent('15 de 22 vezes em dezembro, mais 2 justificadas 77%')
      expect(cheer()).toHaveTextContent('Dezembro fecha com 15. Em janeiro, a conta recomeça.')
    })

    it('hoje trocado: elogia a troca, com a mesma conta', async () => {
      server({ excuses: [{ ...SUSPENDED, swaps: [{ date: '2026-12-30', activity: 'Natação', otherHabitId: null }] }] })
      await edit()

      expect(within(cheer()).getByRole('heading', { name: 'Boa troca, Ana!' })).toBeVisible()
      expect(cheer()).toHaveTextContent('15 de 22 vezes em dezembro, mais 2 justificadas 77%')
    })

    it('meta completa com justificativas é "mantida", não "batida"', async () => {
      const most = Array.from({ length: 29 }, (_, index) => `2026-12-${String(index + 1).padStart(2, '0')}`)
      server({
        habits: [{ ...MUAY_THAI, weeklyGoal: 7 }],
        checks: { [MUAY_THAI.id]: most },
        excuses: [SUSPENDED],
      })
      await edit()

      expect(within(cheer()).getByRole('heading', { name: 'Meta do mês mantida, Ana!' })).toBeVisible()
      expect(cheer()).toHaveTextContent('29 de 31 vezes em dezembro, mais 2 justificadas 100%')
      expect(cheer()).toHaveTextContent('Você fez 29, e as justificativas cobrem as 2 que faltaram.')
    })

    it('uma semana parada não fecha o mês de um hábito de uma vez por semana', async () => {
      server({
        habits: [{ ...MUAY_THAI, weeklyGoal: 1 }],
        checks: {},
        excuses: [{ ...SUSPENDED, from: '2026-12-06', to: '2026-12-12' }],
      })
      await edit()

      expect(cheer()).toHaveTextContent('0 de 4 vezes em dezembro, mais 1 justificada 25%')
    })

    it('hábito novo justificado para trás: o mês conta desde o primeiro dia justificado', async () => {
      server({
        checks: {},
        createdAt: { [MUAY_THAI.id]: '2026-12-30T12:00:00.000Z' },
        excuses: [{ ...SUSPENDED, from: '2026-12-28' }],
      })
      await edit()

      expect(cheer()).toHaveTextContent('0 de 4 vezes em dezembro, desde o dia 28, mais 4 justificadas 100%')
    })
  })
})

describe('Visão do ano', () => {
  /** Abre o app direto na visão do ano e espera a folha carregar. */
  async function openYear(search = '') {
    window.history.replaceState(null, '', `/ano${search}`)
    const user = userEvent.setup()
    render(<App />)
    await waitFor(() => expect(screen.getByRole('region', { name: /^Visão de/ })).toHaveAttribute('aria-busy', 'false'))
    return user
  }

  const summary = (name: string) => screen.getByRole('article', { name })
  const months = (name: string) =>
    within(within(summary(name)).getByRole('list', { name: 'Mês a mês' })).getAllByRole('listitem')

  it('o botão do cabeçalho abre o resumo de todos os hábitos', async () => {
    fakeServer({
      habits: [GYM, READING],
      checks: { [GYM.id]: ['2026-03-04', '2026-03-06', '2026-12-09'], [READING.id]: ['2026-12-01'] },
      createdAt: { [READING.id]: '2026-11-20T12:00:00.000Z' },
    })
    const user = await openCalendar()

    await user.click(screen.getByRole('link', { name: 'Visão do ano' }))

    expect(await screen.findByRole('article', { name: 'Academia' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Visão do ano' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('heading', { name: '2026' })).toBeVisible()
    expect(document.title).toBe('Visão de 2026 | Hábitos')

    expect(summary('Academia')).toHaveTextContent('Criado em 3 de março de 2026')
    expect(summary('Academia')).toHaveTextContent('3 vezes em 2026, 3 no total')
    expect(months('Academia')).toHaveLength(12)
    expect(months('Academia')[1]).toHaveTextContent('fevereiro: sem registro')
    expect(months('Academia')[2]).toHaveTextContent('março: 2 vezes')
    expect(months('Academia')[3]).toHaveTextContent('abril: 0 vezes')
    expect(months('Academia')[11]).toHaveTextContent('dezembro: 1 vez')

    expect(summary('Leitura')).toHaveTextContent('Criado em 20 de novembro de 2026')
    expect(summary('Leitura')).toHaveTextContent('1 vez em 2026, 1 no total')
  })

  it('mostra os dias justificados e as trocas de cada mês, com os sinais do calendário', async () => {
    const swaps = [{ date: '2026-11-03', activity: 'Corrida', otherHabitId: null }]
    const excuse: HabitExcuse = {
      id: 'e-1',
      habitId: GYM.id,
      reason: 'Treino suspenso',
      from: '2026-10-30',
      to: '2026-11-06',
      swaps,
    }
    fakeServer({ habits: [GYM, READING], checks: { [GYM.id]: ['2026-11-06'] }, excuses: [excuse] })
    await openYear()

    expect(months('Academia')[9]).toHaveTextContent('outubro: 0 vezes, 2 dias justificados')
    expect(months('Academia')[10]).toHaveTextContent('novembro: 1 vez, 5 dias justificados, 1 troca')
    expect(within(months('Academia')[9]).getByTestId('justificado')).toBeInTheDocument()
    expect(within(months('Academia')[9]).queryByTestId('trocado')).not.toBeInTheDocument()
    expect(within(months('Academia')[10]).getByTestId('trocado').closest('[title]')).toHaveAttribute(
      'title',
      '“Academia” em novembro: 5 dias justificados, 1 troca',
    )
    expect(summary('Academia')).toHaveTextContent('7 dias justificados em 2026')
    expect(summary('Academia')).toHaveTextContent('1 troca')
    expect(months('Academia')[11]).toHaveTextContent(/dezembro: 0 vezes$/)
    expect(summary('Leitura')).not.toHaveTextContent('justificado')
  })

  it('volta aos anos com história, e o total soma todos eles', async () => {
    fakeServer({
      habits: [GYM, READING],
      checks: { [GYM.id]: ['2025-10-01', '2025-10-02', '2026-01-05'] },
      createdAt: { [GYM.id]: '2025-09-10T12:00:00.000Z' },
    })
    const user = await openYear()
    expect(summary('Academia')).toHaveTextContent('1 vez em 2026, 3 no total')
    expect(screen.getByRole('button', { name: 'Próximo ano' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Ano anterior' }))

    expect(screen.getByRole('heading', { name: '2025' })).toBeVisible()
    expect(window.location.search).toBe('?ano=2025')
    expect(summary('Academia')).toHaveTextContent('2 vezes em 2025, 3 no total')
    // A Leitura só começou em 2026.
    expect(screen.queryByRole('article', { name: 'Leitura' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ano anterior' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Próximo ano' }))
    expect(screen.getByRole('heading', { name: '2026' })).toBeVisible()
    expect(window.location.search).toBe('')
  })

  it('"Voltar ao mês" leva ao calendário', async () => {
    fakeServer({ habits: [GYM] })
    const user = await openYear()

    await user.click(screen.getByRole('link', { name: 'Voltar ao mês' }))

    expect(await screen.findByRole('heading', { name: 'dezembro 2026' })).toBeVisible()
    expect(window.location.pathname).toBe('/')
  })

  it('conta a marca feita agora no calendário', async () => {
    fakeServer({ habits: [GYM] })
    const user = await openCalendar()
    await user.click(habitRow(/Academia/))
    await waitFor(() => expect(habitRow(/Academia/)).toBeChecked())

    await user.click(screen.getByRole('link', { name: 'Visão do ano' }))

    expect(await screen.findByRole('article', { name: 'Academia' })).toHaveTextContent('1 vez em 2026, 1 no total')
  })

  it.each(['?ano=2027', '?ano=abc'])('URL %s mostra o ano atual', async (search) => {
    fakeServer({ habits: [GYM] })
    await openYear(search)

    expect(screen.getByRole('heading', { name: '2026' })).toBeVisible()
  })

  it('num ano antes de tudo, diz que nenhum hábito tinha começado', async () => {
    fakeServer({ habits: [GYM] })
    await openYear('?ano=2020')

    expect(screen.getByText('Nenhum hábito tinha começado em 2020.')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Ano anterior' })).toBeDisabled()
  })

  it('sem nenhum hábito, manda cadastrar o primeiro no calendário', async () => {
    fakeServer()
    await openYear()

    expect(screen.getByText('Nenhum hábito ainda. Volte ao mês e cadastre o primeiro.')).toBeVisible()
  })

  it('se a carga falhar, dá para tentar de novo', async () => {
    const server = fakeServer({ habits: [GYM], answers: { 'GET /api/habits/history': () => json(500, {}) } })
    const user = await openYear()

    expect(screen.getByRole('alert')).toHaveTextContent('Não foi possível carregar a visão do ano')
    server.state.answers = {}
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))

    expect(await screen.findByRole('article', { name: 'Academia' })).toBeVisible()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('Tema', () => {
  it('o interruptor liga o modo escuro e lembra a escolha', async () => {
    fakeServer()
    const user = await openCalendar()

    await user.click(screen.getByRole('switch', { name: 'Modo escuro' }))

    expect(screen.getByRole('switch', { name: 'Modo escuro' })).toBeChecked()
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem('habits.theme')).toBe('dark')
  })
})
