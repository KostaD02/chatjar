import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';

import type { Request } from 'express';

import { CommonExceptionKeys, ExceptionStatusKeys } from '@chatjar/infra';

import { ExceptionService } from './exception.service';
import { isSameOrigin } from './same-origin';

const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];

@Injectable()
export class SameOriginGuard implements CanActivate {
  constructor(private readonly exceptionService: ExceptionService) {}

  canActivate(context: ExecutionContext): boolean {
    const { method, headers } = context.switchToHttp().getRequest<Request>();

    if (SAFE_METHODS.includes(method) || isSameOrigin(headers)) {
      return true;
    }

    return this.exceptionService.throw(
      ExceptionStatusKeys.Forbidden,
      'Cross-origin requests are not allowed',
      [CommonExceptionKeys.CrossOrigin],
    );
  }
}
