import { IncomingMessage } from 'node:http';

import { Injectable } from '@nestjs/common';

import { ActorRef } from '@chatjar/infra';

import { readGuestCookie } from './guest-cookie';
import { GuestService } from './guest.service';

@Injectable()
export class ActorService {
  constructor(private readonly guestService: GuestService) {}

  async resolve(request: IncomingMessage): Promise<ActorRef | null> {
    const session = await this.guestService.resume(readGuestCookie(request));

    return session?.actor ?? null;
  }
}
