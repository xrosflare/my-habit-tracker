/** O que a pessoa usa. Num campo, a dica pode estar no `<label>` em volta, que é o que aparece. */
const CONTROLS = 'button, a[href], input, select, textarea'

/** O que a pessoa lê: desenhos, carimbos e luzes. A dica pode vir do elemento em volta. */
const SIGNS = 'svg, [role="img"], [data-filled], [data-lamp]'

const describe = (element: Element) =>
  `<${element.tagName.toLowerCase()}> ${element.getAttribute('aria-label') ?? element.textContent?.trim() ?? ''}`.trim()

const controlHint = (element: Element) =>
  element.getAttribute('title') ?? element.closest('label')?.getAttribute('title') ?? ''

/**
 * O que está errado com as dicas (`title`) da tela: botão, link, campo ou ícone
 * sem dica, e dois controles com a mesma. Vazio quando está tudo certo.
 */
export function hintProblems(root: Element = document.body): string[] {
  const controls = [...root.querySelectorAll(CONTROLS)]
  const missing = [
    ...controls.filter((element) => !controlHint(element).trim()),
    ...[...root.querySelectorAll(SIGNS)].filter((element) => !element.closest('[title]')?.getAttribute('title')?.trim()),
  ].map((element) => `sem dica: ${describe(element)}`)

  const hints = controls.map(controlHint).filter(Boolean)
  const repeated = hints.filter((hint, index) => hints.indexOf(hint) !== index).map((hint) => `dica repetida: ${hint}`)
  return [...missing, ...repeated]
}
