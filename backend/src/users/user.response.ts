import { findDevUser } from '../auth/dev/dev-users.js';
import type { User } from './user.entity.js';

export interface UserResponse {
  id: string;
  name: string;
  username: string | null;
  /** Usuário fictício do modo DEV: a tela mostra que não é uma conta de verdade. */
  dev: boolean;
}

export function toUserResponse(
  user: Pick<User, 'id' | 'name' | 'username'>,
): UserResponse {
  const { id, name, username } = user;
  return { id, name, username, dev: findDevUser(id) !== undefined };
}
