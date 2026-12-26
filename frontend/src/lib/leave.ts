/**
 * Sai do React para um endereço que o servidor responde. Usa `replace`: o botão
 * Voltar não cai de novo numa tela que só estava de passagem.
 */
export function leaveFor(url: string) {
  window.location.replace(url)
}
