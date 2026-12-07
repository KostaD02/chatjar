import {
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';

import type { Request, Response } from 'express';

import { Identity } from '@chatjar/infra';

import {
  clearGuestCookie,
  readGuestCookie,
  setGuestCookie,
} from './guest-cookie';
import { GuestService } from './guest.service';

@Controller('identity')
export class IdentityController {
  constructor(private readonly guestService: GuestService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  async current(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Identity> {
    const session = await this.guestService.resume(readGuestCookie(request));

    if (session) {
      setGuestCookie(response, session.token);
    }

    return { actor: session?.actor ?? null };
  }

  @Post('guest')
  @HttpCode(HttpStatus.OK)
  async joinAsGuest(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Identity> {
    const session =
      (await this.guestService.resume(readGuestCookie(request))) ??
      (await this.guestService.create());

    setGuestCookie(response, session.token);

    return { actor: session.actor };
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  async leave(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.guestService.delete(readGuestCookie(request));
    clearGuestCookie(response);
  }
}
