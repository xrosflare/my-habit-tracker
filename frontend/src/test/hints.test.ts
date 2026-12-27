import { afterEach, describe, expect, it } from 'vitest'
import { hintProblems } from './hints'

const show = (html: string) => {
  document.body.innerHTML = html
  return hintProblems()
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('hintProblems', () => {
  it.each([
    ['botão só com ícone', '<button aria-label="Fechar"><b>×</b></button>'],
    ['botão com o texto escondido', '<button>  <span class="visually-hidden">Fechar</span></button>'],
    ['texto que não diz tudo', '<button aria-label="9 de dezembro">9</button>'],
    ['botão bloqueado', '<button disabled>Salvando…</button>'],
    ['campo bloqueado', '<label>Nome <input disabled></label>'],
    ['campo sem rótulo', '<input>'],
    ['ícone', '<span><svg></svg></span>'],
    ['ícone com a dica vazia', '<span title=" "><svg></svg></span>'],
    ['luz de status', '<span data-lamp="ok"></span>'],
  ])('cobra a dica: %s', (_, html) => {
    expect(show(html)).toHaveLength(1)
    expect(show(html)[0]).toMatch(/^sem dica: </)
  })

  it.each([
    ['botão com texto claro', '<button>Salvar hábito</button>'],
    ['link com texto claro', '<a href="/ano">Visão do ano</a>'],
    ['campo com rótulo', '<label for="nome">Nome</label><input id="nome">'],
    ['botão de ícone com dica', '<button aria-label="Fechar" title="Fechar esta janela"><svg></svg></button>'],
    ['opção com a dica no rótulo', '<label title="Violão"><input type="radio"><svg></svg></label>'],
    ['botão bloqueado com o motivo', '<button disabled title="Espere: salvando">Salvar</button>'],
  ])('aceita: %s', (_, html) => {
    expect(show(html)).toEqual([])
  })

  it('acusa a mesma dica em dois botões, menos quando é o motivo do bloqueio', () => {
    expect(show('<button title="Editar">A</button><button title="Editar">B</button>')).toEqual(['dica repetida: Editar'])
    expect(show('<button disabled title="Espere">A</button><button disabled title="Espere">B</button>')).toEqual([])
  })
})
