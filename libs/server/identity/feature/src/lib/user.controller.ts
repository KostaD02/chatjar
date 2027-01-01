import { Controller, Get, Header, Param, Post, Query } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

import { ActorRef, Page, ResetLink, UserSummary } from '@chatjar/infra';

import { ActorService } from './actor.service';
import { Auth } from './auth.decorator';
import { PasswordResetService } from './password-reset.service';
import { AccountQueryDto, UserParamsDto, UserQueryDto } from './user.dto';
import { UserService } from './user.service';

@ApiTags('Admin')
@Controller('admin')
@Auth('admin')
export class UserController {
  constructor(
    private readonly actorService: ActorService,
    private readonly userService: UserService,
    private readonly passwordResetService: PasswordResetService,
  ) {}

  @Get('accounts')
  @ApiOperation({ summary: 'Find users and bots by name' })
  @ApiOkResponse({
    description:
      'Body: `[{ kind, id, name }]`, without admins. At most 20 of each.',
  })
  @Header('Cache-Control', 'no-store')
  searchAccounts(@Query() { search }: AccountQueryDto): Promise<ActorRef[]> {
    return this.actorService.searchAccounts(search);
  }

  @Get('users')
  @ApiOperation({ summary: 'List users, 50 at a time' })
  @ApiOkResponse({ description: 'Body: `{ items, hasMore }`, newest first.' })
  @Header('Cache-Control', 'no-store')
  list(@Query() { search, before }: UserQueryDto): Promise<Page<UserSummary>> {
    return this.userService.list(search, before);
  }

  @Post('users/:userId/reset-link')
  @ApiOperation({ summary: 'Create a password reset link' })
  @ApiCreatedResponse({
    description: 'Body: `{ token }`. It works once, within 24 hours.',
  })
  @ApiNotFoundResponse({
    description:
      'There is no such user, or it is an admin. errorKey: `errors.not_found`.',
  })
  createResetLink(@Param() { userId }: UserParamsDto): Promise<ResetLink> {
    return this.passwordResetService.create(userId);
  }
}
