import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CentralClient } from '../central/central.client.js';
import { SessionEntity } from './session.entity.js';

/** Do contrato: nenhuma sessão daqui passa de 5 minutos sem perguntar à Central. */
export const REVALIDATE_AFTER_MS = 5 * 60_000;

/** A ligação entre as sessões daqui e a sessão da Central que as sustenta. */
@Injectable()
export class CentralSessions {
  /** Renovações em andamento: várias chamadas juntas perguntam uma vez só. */
  private readonly renewing = new Map<string, Promise<boolean>>();

  constructor(
    @InjectRepository(SessionEntity)
    private readonly sessions: Repository<SessionEntity>,
    private readonly central: CentralClient,
  ) {}

  /**
   * Se o login ainda vale na Central. Dentro dos 5 minutos, confia na última
   * resposta; quem sai antes disso cai pelo aviso de saída. Com a Central fora
   * do ar, lança 503 em vez de deixar passar.
   */
  async isStillValid(sessionId: string): Promise<boolean> {
    const session = await this.sessions.findOne({
      select: { id: true, checkedAt: true, refreshToken: true },
      where: { id: sessionId },
    });
    if (!session?.checkedAt || !session.refreshToken) return false;
    const age = Date.now() - session.checkedAt.getTime();
    if (age < REVALIDATE_AFTER_MS) return true;

    let pending = this.renewing.get(sessionId);
    if (!pending) {
      pending = this.renew(sessionId, session.refreshToken).finally(() =>
        this.renewing.delete(sessionId),
      );
      this.renewing.set(sessionId, pending);
    }
    return pending;
  }

  /** O ID token da sessão, que a Central exige para encerrar o login dela. */
  async idTokenOf(sessionId: string): Promise<string | null> {
    const session = await this.sessions.findOne({
      select: { id: true, idToken: true },
      where: { id: sessionId },
    });
    return session?.idToken ?? null;
  }

  /** Aviso de saída: encerra aquela sessão da Central ou, sem `sid`, todas da pessoa. */
  async end({ sid, sub }: { sid?: string; sub?: string }): Promise<void> {
    if (sid) await this.sessions.delete({ centralSid: sid });
    else if (sub) await this.sessions.delete({ userId: sub });
  }

  private async renew(id: string, refreshToken: string): Promise<boolean> {
    const tokens = await this.central.renew(refreshToken);
    if (!tokens) return false;
    // `update`, e não `save`: se o aviso de saída chegou no meio, a linha já não
    // existe e não pode voltar.
    const { affected } = await this.sessions.update(
      { id },
      {
        checkedAt: new Date(),
        ...(tokens.idToken && { idToken: tokens.idToken }),
        ...(tokens.refreshToken && { refreshToken: tokens.refreshToken }),
      },
    );
    return affected === 1;
  }
}
