import { HttpException, HttpStatus } from '@nestjs/common';

import { CommonExceptionKeys, ExceptionStatusKeys } from '@chatjar/infra';

import { ExceptionService } from './exception.service';

const capture = (fn: () => never): HttpException => {
  try {
    return fn();
  } catch (error) {
    return error as HttpException;
  }
};

describe('ExceptionService', () => {
  it('throws an HttpException with the status and body for the given key', () => {
    const service = new ExceptionService();

    const exception = capture(() =>
      service.throw(ExceptionStatusKeys.Conflict, 'Already exists', [
        CommonExceptionKeys.InvalidValue,
      ]),
    );

    expect(exception).toBeInstanceOf(HttpException);
    expect(exception.getStatus()).toBe(HttpStatus.CONFLICT);
    expect(exception.getResponse()).toEqual({
      statusCode: HttpStatus.CONFLICT,
      error: ExceptionStatusKeys.Conflict,
      errorKeys: [CommonExceptionKeys.InvalidValue],
      message: 'Already exists',
    });
  });
});
