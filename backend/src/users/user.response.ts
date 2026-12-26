import type { User } from './user.entity.js';

export interface UserResponse {
  id: string;
  name: string;
  username: string | null;
}

export function toUserResponse(user: User): UserResponse {
  return { id: user.id, name: user.name, username: user.username };
}
