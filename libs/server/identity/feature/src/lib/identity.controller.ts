import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  Put,
  Req,
  Res,
} from '@nestjs/common';

import type { Request, Response } from 'express';

import { Identity } from '@chatjar/infra';

import {
  NewCredentialsDto,
  PasswordChangeDto,
  PasswordResetDto,
  SignInDto,
} from './identity.dto';
import { IdentityService } from './identity.service';

@Controller('identity')
export class IdentityController {
  constructor(private readonly identityService: IdentityService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  load(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Identity> {
    return this.identityService.load(request, response);
  }

  @Post('guest')
  @HttpCode(HttpStatus.OK)
  joinAsGuest(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Identity> {
    return this.identityService.joinAsGuest(request, response);
  }

  @Post('sign-up')
  signUp(
    @Body() dto: NewCredentialsDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Identity> {
    return this.identityService.signUp(dto, request, response);
  }

  @Post('sign-in')
  @HttpCode(HttpStatus.OK)
  signIn(
    @Body() dto: SignInDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Identity> {
    return this.identityService.signIn(dto, request, response);
  }

  @Post('setup')
  @HttpCode(HttpStatus.OK)
  setUp(
    @Body() dto: NewCredentialsDto,
    @Req() request: Request,
  ): Promise<Identity> {
    return this.identityService.setUp(dto, request);
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  resetPassword(
    @Body() dto: PasswordResetDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Identity> {
    return this.identityService.resetPassword(dto, request, response);
  }

  @Put('password')
  @HttpCode(HttpStatus.NO_CONTENT)
  changePassword(
    @Body() dto: PasswordChangeDto,
    @Req() request: Request,
  ): Promise<void> {
    return this.identityService.changePassword(dto, request);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  leave(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    return this.identityService.leave(request, response);
  }
}
