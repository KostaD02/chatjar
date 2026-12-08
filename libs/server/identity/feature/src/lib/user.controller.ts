import {
  Controller,
  Get,
  Header,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';

import { Page, ResetLink, UserSummary } from '@chatjar/infra';

import { AdminGuard } from './admin.guard';
import { PasswordResetService } from './password-reset.service';
import { UserParamsDto, UserQueryDto } from './user.dto';
import { UserService } from './user.service';

@Controller('admin/users')
@UseGuards(AdminGuard)
export class UserController {
  constructor(
    private readonly userService: UserService,
    private readonly passwordResetService: PasswordResetService,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  list(@Query() { search, before }: UserQueryDto): Promise<Page<UserSummary>> {
    return this.userService.list(search, before);
  }

  @Post(':userId/reset-link')
  createResetLink(@Param() { userId }: UserParamsDto): Promise<ResetLink> {
    return this.passwordResetService.create(userId);
  }
}
