import {
  Controller,
  Get,
  Header,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';

import { ActorRef, Page, ResetLink, UserSummary } from '@chatjar/infra';

import { ActorService } from './actor.service';
import { AdminGuard } from './admin.guard';
import { PasswordResetService } from './password-reset.service';
import { AccountQueryDto, UserParamsDto, UserQueryDto } from './user.dto';
import { UserService } from './user.service';

@Controller('admin')
@UseGuards(AdminGuard)
export class UserController {
  constructor(
    private readonly actorService: ActorService,
    private readonly userService: UserService,
    private readonly passwordResetService: PasswordResetService,
  ) {}

  @Get('accounts')
  @Header('Cache-Control', 'no-store')
  searchAccounts(@Query() { search }: AccountQueryDto): Promise<ActorRef[]> {
    return this.actorService.searchAccounts(search);
  }

  @Get('users')
  @Header('Cache-Control', 'no-store')
  list(@Query() { search, before }: UserQueryDto): Promise<Page<UserSummary>> {
    return this.userService.list(search, before);
  }

  @Post('users/:userId/reset-link')
  createResetLink(@Param() { userId }: UserParamsDto): Promise<ResetLink> {
    return this.passwordResetService.create(userId);
  }
}
