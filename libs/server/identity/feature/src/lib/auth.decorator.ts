import { applyDecorators, UseGuards } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { ActorGuard } from './actor.guard';
import { AdminGuard } from './admin.guard';
import { UserGuard } from './user.guard';

const ACCESS = {
  guest: [
    UseGuards(ActorGuard),
    ApiUnauthorizedResponse({
      description:
        'Not joined as a guest or signed in. errorKey: `errors.unauthorized`.',
    }),
  ],
  user: [
    UseGuards(UserGuard),
    ApiForbiddenResponse({
      description: 'Only for registered users. errorKey: `errors.forbidden`.',
    }),
  ],
  admin: [
    UseGuards(AdminGuard),
    ApiForbiddenResponse({
      description: 'Only for admins. errorKey: `errors.forbidden`.',
    }),
  ],
};

export const Auth = (role: keyof typeof ACCESS) =>
  applyDecorators(ApiCookieAuth(), ...ACCESS[role]);
