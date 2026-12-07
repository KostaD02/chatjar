import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';

import { GuestService } from './guest.service';
import { IdentityController } from './identity.controller';

const SESSION = {
  actor: { kind: 'guest', id: 'guest-1', name: 'quiet-otter-4821' },
  token: 'token',
};

describe('IdentityController', () => {
  let app: NestExpressApplication;
  let baseUrl: string;

  const guestService = {
    resume: vi.fn(),
    create: vi.fn(),
    delete: vi.fn(),
  };

  const request = (
    path: string,
    method: string,
    headers: Record<string, string> = {},
  ) =>
    fetch(`${baseUrl}${path}`, {
      method,
      headers: { cookie: 'chatjar_guest=token', ...headers },
    });

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [IdentityController],
      providers: [{ provide: GuestService, useValue: guestService }],
    }).compile();

    app = module.createNestApplication<NestExpressApplication>();
    app.set('trust proxy', 1);
    await app.listen(0, '127.0.0.1');
    baseUrl = await app.getUrl();
  });

  beforeEach(() => {
    guestService.resume.mockReset().mockResolvedValue(null);
    guestService.create.mockReset().mockResolvedValue(SESSION);
    guestService.delete.mockReset();
  });

  afterAll(() => app.close());

  it('returns no actor and sets no cookie for a new visitor', async () => {
    const response = await request('/identity', 'GET');

    expect(await response.json()).toEqual({ actor: null });
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('returns the current guest and renews the cookie', async () => {
    guestService.resume.mockResolvedValue(SESSION);

    const response = await request('/identity', 'GET');

    expect(guestService.resume).toHaveBeenCalledWith('token');
    expect(await response.json()).toEqual({ actor: SESSION.actor });
    expect(response.headers.get('set-cookie')).toContain('chatjar_guest=token');
  });

  it('creates a guest with a protected cookie', async () => {
    const response = await request('/identity/guest', 'POST');
    const cookie = response.headers.get('set-cookie');

    expect(await response.json()).toEqual({ actor: SESSION.actor });
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');
    expect(cookie).toContain('Max-Age=2592000');
    expect(cookie).not.toContain('Secure');
  });

  it('marks the cookie secure behind an HTTPS proxy', async () => {
    const response = await request('/identity/guest', 'POST', {
      'x-forwarded-proto': 'https',
    });

    expect(response.headers.get('set-cookie')).toContain('Secure');
  });

  it('keeps an existing guest when joining again', async () => {
    guestService.resume.mockResolvedValue(SESSION);

    await request('/identity/guest', 'POST');

    expect(guestService.create).not.toHaveBeenCalled();
  });

  it('deletes the guest and the cookie when leaving', async () => {
    const response = await request('/identity', 'DELETE');

    expect(response.status).toBe(204);
    expect(guestService.delete).toHaveBeenCalledWith('token');
    expect(response.headers.get('set-cookie')).toContain(
      'chatjar_guest=; Path=/; Expires=Thu, 01 Jan 1970',
    );
  });
});
