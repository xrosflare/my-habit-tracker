import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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
    server.state.answers = { 'GET /api/habits/checks': answer }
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
      { path: `/api/habits/${GYM.id}`, body: { name: 'Academia', weeklyGoal: 1, color: 'blue', icon: 'dumbbell' } },
    ])
  })

  it('excluir pede confirmação antes de apagar', async () => {
    const { calls } = fakeServer({ habits: [GYM, READING] })
    const user = await openCalendar()

    await user.click(screen.getByRole('button', { name: 'Editar Academia' }))
    await user.click(screen.getByRole('button', { name: 'Excluir hábito' }))
    expect(screen.getByText('Excluir “Academia” apaga também todos os dias marcados.')).toBeVisible()
    expect(calls('DELETE')).toEqual([])
    await user.click(screen.getByRole('button', { name: 'Excluir tudo' }))

    await waitFor(() => expect(screen.queryByRole('checkbox', { name: /Academia/ })).not.toBeInTheDocument())
    expect(habitRow(/Leitura/)).toBeVisible()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(calls('DELETE')).toEqual([{ path: `/api/habits/${GYM.id}`, body: undefined }])
    expect(toasts()[0]).toHaveTextContent('“Academia” excluído.')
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

    await user.click(screen.getByRole('radio', { name: '2' }))
    expect(cheer()).toHaveTextContent('9 de 9 vezes em dezembro 100%')
    await user.click(screen.getByRole('radio', { name: 'Leitura' }))
    expect(cheer()).toHaveTextContent('Mês lido de capa a capa.')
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
