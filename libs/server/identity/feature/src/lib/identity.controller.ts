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
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import type { Request, Response } from 'express';

import { Identity } from '@chatjar/infra';

import {
  NewCredentialsDto,
  PasswordChangeDto,
  PasswordResetDto,
  SignInDto,
} from './identity.dto';
import { IdentityService } from './identity.service';

@ApiTags('Identity')
@Controller('identity')
export class IdentityController {
  constructor(private readonly identityService: IdentityService) {}

  @Get()
  @ApiOperation({ summary: 'Load who is using this browser' })
  @ApiOkResponse({
    description:
      'Body: `{ actor, needsSetup, isAdmin, ban, allowsGuests }`. `actor` is null for someone who has not joined.',
  })
  @Header('Cache-Control', 'no-store')
  load(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Identity> {
    return this.identityService.load(request, response);
  }

  @Post('guest')
  @ApiOperation({ summary: 'Join with a random nickname' })
  @ApiOkResponse({
    description:
      'Joined, or the current identity when there already is one. Sets the guest cookie.',
  })
  @ApiForbiddenResponse({
    description:
      'Guests are turned off. errorKey: `errors.identity.guests_off`.',
  })
  @ApiTooManyRequestsResponse({
    description:
      'Too many guests joined in the last minute. errorKey: `errors.identity.too_many_guests`.',
  })
  @ApiServiceUnavailableResponse({
    description:
      'No free nickname was found. errorKey: `errors.service_unavailable`.',
  })
  @HttpCode(HttpStatus.OK)
  joinAsGuest(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Identity> {
    return this.identityService.joinAsGuest(request, response);
  }

  @Post('sign-up')
  @ApiOperation({ summary: 'Create an account' })
  @ApiCreatedResponse({ description: 'Signed up. Sets the session cookie.' })
  @ApiBadRequestResponse({
    description:
      'The username or password is not allowed. Possible errorKeys: `errors.identity.invalid_username`, `errors.identity.reserved_username`, `errors.identity.invalid_password`.',
  })
  @ApiForbiddenResponse({
    description:
      'Not possible while muted or banned. errorKey: `errors.identity.restricted`.',
  })
  @ApiConflictResponse({
    description:
      'Someone else has this username. errorKey: `errors.identity.username_taken`.',
  })
  @ApiTooManyRequestsResponse({
    description:
      'Too many accounts were created in the last minute. errorKey: `errors.identity.too_many_sign_ups`.',
  })
  signUp(
    @Body() dto: NewCredentialsDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Identity> {
    return this.identityService.signUp(dto, request, response);
  }

  @Post('sign-in')
  @ApiOperation({ summary: 'Sign in with a username and password' })
  @ApiOkResponse({ description: 'Signed in. Sets the session cookie.' })
  @ApiBadRequestResponse({
    description:
      'Body validation failed. Possible errorKeys: `errors.identity.invalid_username`, `errors.identity.wrong_credentials`.',
  })
  @ApiUnauthorizedResponse({
    description:
      'Wrong username or password. errorKey: `errors.identity.wrong_credentials`.',
  })
  @ApiTooManyRequestsResponse({
    description:
      'Too many attempts for this username. errorKey: `errors.identity.too_many_sign_ins`.',
  })
  @HttpCode(HttpStatus.OK)
  signIn(
    @Body() dto: SignInDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Identity> {
    return this.identityService.signIn(dto, request, response);
  }

  @Post('setup')
  @ApiOperation({
    summary: 'Replace the generated admin username and password',
  })
  @ApiOkResponse({
    description:
      'The first admin is ready, and its other sessions are signed out.',
  })
  @ApiBadRequestResponse({
    description:
      'The username or password is not allowed, or the password is still the generated one. Possible errorKeys: `errors.identity.invalid_username`, `errors.identity.reserved_username`, `errors.identity.invalid_password`, `errors.identity.same_password`.',
  })
  @ApiUnauthorizedResponse({
    description:
      'Not signed in as the generated admin. errorKey: `errors.unauthorized`.',
  })
  @ApiConflictResponse({
    description:
      'Someone else has this username. errorKey: `errors.identity.username_taken`.',
  })
  @ApiTooManyRequestsResponse({
    description:
      'Too many attempts. errorKey: `errors.identity.too_many_sign_ins`.',
  })
  @HttpCode(HttpStatus.OK)
  setUp(
    @Body() dto: NewCredentialsDto,
    @Req() request: Request,
  ): Promise<Identity> {
    return this.identityService.setUp(dto, request);
  }

  @Post('reset-password')
  @ApiOperation({ summary: 'Set a new password with a reset link' })
  @ApiOkResponse({
    description:
      'Signed in with the new password, and all other sessions are signed out.',
  })
  @ApiBadRequestResponse({
    description:
      'The link is wrong, used or older than 24 hours, or the password is not allowed. Possible errorKeys: `errors.identity.invalid_reset_link`, `errors.identity.invalid_password`.',
  })
  @HttpCode(HttpStatus.OK)
  resetPassword(
    @Body() dto: PasswordResetDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Identity> {
    return this.identityService.resetPassword(dto, request, response);
  }

  @Put('password')
  @ApiOperation({ summary: 'Change your own password' })
  @ApiNoContentResponse({
    description: 'Changed, and all other sessions are signed out.',
  })
  @ApiBadRequestResponse({
    description:
      'The current password is wrong, or the new one is not allowed. Possible errorKeys: `errors.identity.wrong_password`, `errors.identity.invalid_password`.',
  })
  @ApiUnauthorizedResponse({
    description: 'Not signed in. errorKey: `errors.unauthorized`.',
  })
  @ApiTooManyRequestsResponse({
    description:
      'Too many attempts. errorKey: `errors.identity.too_many_sign_ins`.',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  changePassword(
    @Body() dto: PasswordChangeDto,
    @Req() request: Request,
  ): Promise<void> {
    return this.identityService.changePassword(dto, request);
  }

  @Delete()
  @ApiOperation({ summary: 'Sign out, or leave as a guest' })
  @ApiNoContentResponse({ description: 'Left. Both cookies are cleared.' })
  @ApiForbiddenResponse({
    description:
      "Guests can't leave while muted or banned. errorKey: `errors.identity.restricted`.",
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  leave(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    return this.identityService.leave(request, response);
  }
}
