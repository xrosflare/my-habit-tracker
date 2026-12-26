import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { DEV_USERNAMES, DEV_USERS } from './dev-users.js';
import { User } from './user.entity.js';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  findById(id: string): Promise<User | null> {
    return this.users.findOneBy({ id });
  }

  /** Cria os usuários de desenvolvimento que faltarem; os existentes ficam como estão. */
  async ensureDevUsers(): Promise<void> {
    await this.users
      .createQueryBuilder()
      .insert()
      .values(DEV_USERS.map((user) => ({ ...user })))
      .orIgnore()
      .execute();
  }

  /** Os usuários de desenvolvimento, na ordem de dev-users.ts. */
  async findDevUsers(): Promise<User[]> {
    const users = await this.users.findBy({ username: In(DEV_USERNAMES) });
    return users.sort(
      (a, b) =>
        DEV_USERNAMES.indexOf(a.username) - DEV_USERNAMES.indexOf(b.username),
    );
  }

  /** `null` se o id não for de um usuário de desenvolvimento. */
  findDevUser(id: string): Promise<User | null> {
    return this.users.findOneBy({ id, username: In(DEV_USERNAMES) });
  }
}
