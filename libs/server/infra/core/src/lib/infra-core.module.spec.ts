import { Body, Controller, Get, Logger, Post } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';

import { Type } from 'class-transformer';
import { IsString, MaxLength, ValidateNested } from 'class-validator';

import {
  CommonExceptionKeys,
  ExceptionStatusKeys,
  HttpExceptionResponse,
} from '@chatjar/infra';

import { ExceptionService } from './exception.service';
import { InfraCoreModule } from './infra-core.module';

class AuthorDto {
  @IsString()
  name!: string;
}

class MessageDto {
  @MaxLength(5, { message: ExceptionStatusKeys.PayloadTooLarge })
  text!: string;

  @ValidateNested()
  @Type(() => AuthorDto)
  author!: AuthorDto;
}

@Controller()
class TestController {
  constructor(private readonly exceptionService: ExceptionService) {}

  @Post('messages')
  create(@Body() dto: MessageDto) {
    return { text: dto.text, isTransformed: dto instanceof MessageDto };
  }

  @Get('forbidden')
  forbidden() {
    this.exceptionService.throw(ExceptionStatusKeys.Forbidden, 'Not allowed', [
      CommonExceptionKeys.InvalidValue,
    ]);
  }

  @Get('crash')
  crash() {
    throw new Error('mongodb://root:secret@db is down');
  }
}

describe('InfraCoreModule', () => {
  let app: NestExpressApplication;
  let baseUrl: string;

  const request = async (path: string, body?: string) => {
    const response = await fetch(`${baseUrl}${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'content-type': 'application/json' },
      body,
    });

    return {
      status: response.status,
      body: (await response.json()) as HttpExceptionResponse,
    };
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [InfraCoreModule],
      controllers: [TestController],
    }).compile();

    app = module.createNestApplication<NestExpressApplication>();
    app.setGlobalPrefix('api');
    await app.listen(0, '127.0.0.1');
    baseUrl = `${await app.getUrl()}/api`;
  });

  afterAll(() => app.close());

  it('accepts a valid body and turns it into the DTO', async () => {
    const { status, body } = await request(
      '/messages',
      JSON.stringify({ text: 'hello', author: { name: 'otter' } }),
    );

    expect(status).toBe(201);
    expect(body).toEqual({ text: 'hello', isTransformed: true });
  });

  it('returns errors thrown through the exception service', async () => {
    const { status, body } = await request('/forbidden');

    expect(status).toBe(403);
    expect(body).toEqual({
      statusCode: 403,
      error: ExceptionStatusKeys.Forbidden,
      errorKeys: [CommonExceptionKeys.InvalidValue],
      message: 'Not allowed',
      path: '/api/forbidden',
      timestamp: expect.any(String),
    });
  });

  it('returns the error key set on a DTO field', async () => {
    const { status, body } = await request(
      '/messages',
      JSON.stringify({ text: 'too long', author: { name: 'otter' } }),
    );

    expect(status).toBe(400);
    expect(body.errorKeys).toEqual([ExceptionStatusKeys.PayloadTooLarge]);
    expect(body.message).toBe('Invalid fields: text');
  });

  it('reports nested and unknown fields without leaking raw validator messages', async () => {
    const { status, body } = await request(
      '/messages',
      JSON.stringify({ text: 'hi', author: { name: 1 }, role: 'admin' }),
    );

    expect(status).toBe(400);
    expect(body.error).toBe(ExceptionStatusKeys.BadRequest);
    expect([...body.errorKeys].sort()).toEqual([
      CommonExceptionKeys.InvalidValue,
      CommonExceptionKeys.UnknownProperty,
    ]);
    expect(body.message).toContain('author.name');
    expect(body.message).toContain('role');
  });

  it.each(['{', '{"text": }', 'nope'])(
    'reports invalid JSON: %s',
    async (payload) => {
      const { status, body } = await request('/messages', payload);

      expect(status).toBe(400);
      expect(body.errorKeys).toEqual([CommonExceptionKeys.InvalidJson]);
    },
  );

  it('keeps the status of body parser errors', async () => {
    const { status, body } = await request(
      '/messages',
      JSON.stringify({ text: 'a'.repeat(200_000) }),
    );

    expect(status).toBe(413);
    expect(body.errorKeys).toEqual([ExceptionStatusKeys.PayloadTooLarge]);
  });

  it('rejects writes sent from another site', async () => {
    const response = await fetch(`${baseUrl}/messages`, {
      method: 'POST',
      headers: { origin: 'https://evil.example' },
    });
    const body = (await response.json()) as HttpExceptionResponse;

    expect(response.status).toBe(403);
    expect(body.errorKeys).toEqual([CommonExceptionKeys.CrossOrigin]);
  });

  it('reports unknown endpoints', async () => {
    const { status, body } = await request('/nope?token=secret');

    expect(status).toBe(404);
    expect(body.errorKeys).toEqual([CommonExceptionKeys.EndpointNotFound]);
    expect(body.path).toBe('/api/nope');
  });

  it('logs unexpected errors and hides their details', async () => {
    const logSpy = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);

    const { status, body } = await request('/crash');

    expect(status).toBe(500);
    expect(JSON.stringify(body)).not.toContain('secret');
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('is down'));

    logSpy.mockRestore();
  });
});
