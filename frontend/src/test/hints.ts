/** O que a pessoa usa. */
const CONTROLS = 'button, a[href], input, select, textarea'
const FIELDS = 'input, select, textarea'

/** O que a pessoa lê: desenhos, carimbos e luzes. A dica pode vir do elemento em volta. */
const SIGNS = 'svg, [role="img"], [data-filled], [data-lamp]'

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement

const describe = (element: Element) =>
  `<${element.tagName.toLowerCase()}> ${element.getAttribute('aria-label') ?? element.textContent?.trim() ?? ''}`.trim()

/** Num campo, a dica pode estar no `<label>` em volta, que é o que aparece. */
const controlHint = (element: Element) =>
  (element.getAttribute('title') ?? element.closest('label')?.getAttribute('title') ?? '').trim()

/** Bloqueado, só ícone, ou com um `aria-label` dizendo o que o texto não diz ("9", "×"). */
function needsHint(control: Element): boolean {
  if (control.matches(':disabled')) return true
  if (control.matches(FIELDS)) return !(control as Field).labels?.length
  const visible = control.cloneNode(true) as Element
  visible.querySelectorAll('svg, .visually-hidden').forEach((element) => element.remove())
  return control.hasAttribute('aria-label') || !visible.textContent?.trim()
}

/**
 * O que está errado com as dicas (`title`) da tela. Precisa de dica o que não se
 * explica sozinho: ícone, botão sem texto claro e o que está bloqueado (o motivo).
 * Botão com texto e campo com rótulo podem ficar sem. Acusa também a mesma dica em
 * dois itens, menos no motivo de um bloqueio. Vazio quando está tudo certo.
 */
export function hintProblems(root: Element = document.body): string[] {
  const controls = [...root.querySelectorAll(CONTROLS)]
  const missing = [
    ...controls.filter((element) => needsHint(element) && !controlHint(element)),
    ...[...root.querySelectorAll(SIGNS)].filter((element) => !element.closest('[title]')?.getAttribute('title')?.trim()),
  ].map((element) => `sem dica: ${describe(element)}`)

  const hints = controls.filter((element) => !element.matches(':disabled')).map(controlHint).filter(Boolean)
  const repeated = hints.filter((hint, index) => hints.indexOf(hint) !== index).map((hint) => `dica repetida: ${hint}`)
  return [...missing, ...repeated]
}
