/**
 * Usuários fictícios de desenvolvimento, garantidos a cada inicialização com
 * DEV_LOGIN_ENABLED=true. São as opções da tela "Quem vai marcar hoje?", na
 * ordem em que aparecem. A validação do ambiente impede o uso em produção.
 */
export const DEV_USERS = [
  { name: 'Ana Souza', username: 'ana' },
  { name: 'Bruno Lima', username: 'bruno' },
  { name: 'Carla Dias', username: 'carla' },
] as const;

export const DEV_USERNAMES: readonly string[] = DEV_USERS.map(
  (user) => user.username,
);
