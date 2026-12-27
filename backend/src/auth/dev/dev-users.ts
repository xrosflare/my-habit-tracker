/**
 * Usuários fictícios do modo DEV (`APP_ENV=DEV`), na ordem em que aparecem na
 * tela de escolha. Os ids são fixos e só deles: os dados de teste nunca se
 * misturam com os de uma pessoa da Central.
 */
export const DEV_USERS = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    name: 'Ana Souza',
    username: 'ana',
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    name: 'Bruno Lima',
    username: 'bruno',
  },
  {
    id: '00000000-0000-4000-8000-000000000003',
    name: 'Carla Dias',
    username: 'carla',
  },
] as const;

export const findDevUser = (id: string) =>
  DEV_USERS.find((user) => user.id === id);
