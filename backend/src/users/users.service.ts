import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './user.entity.js';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  findById(id: string): Promise<User | null> {
    return this.users.findOneBy({ id });
  }

  /** Chamado a cada login: cria a pessoa na primeira vez e atualiza o nome nas outras. */
  async saveOnLogin(
    user: Pick<User, 'id' | 'name' | 'username'>,
  ): Promise<void> {
    // Uma cópia: o `upsert` escreve no objeto que recebe (a data de criação).
    await this.users.upsert({ ...user }, ['id']);
  }
}
