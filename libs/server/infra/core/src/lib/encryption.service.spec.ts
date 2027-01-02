import { Logger } from '@nestjs/common';

import { EncryptionService } from './encryption.service';
import { EnvironmentService } from './environment.service';

const setup = (key = 'a'.repeat(64)) =>
  new EncryptionService({ get: () => key } as unknown as EnvironmentService);

describe('EncryptionService', () => {
  afterEach(() => vi.restoreAllMocks());

  it('reads back what it encrypted', () => {
    const service = setup();
    const encrypted = service.encrypt('secret');

    expect(encrypted).not.toContain('secret');
    expect(service.encrypt('secret')).not.toBe(encrypted);
    expect(service.decrypt(encrypted)).toBe('secret');
  });

  it('reads back encrypted bytes', () => {
    const service = setup();
    const bytes = Buffer.from([0, 255, 128]);

    expect(service.encryptBytes(bytes)).not.toEqual(bytes);
    expect(service.decryptBytes(service.encryptBytes(bytes))).toEqual(bytes);
  });

  it('refuses another key and changed text', () => {
    const encrypted = setup().encrypt('secret');
    const changed = (encrypted[0] === 'A' ? 'B' : 'A') + encrypted.slice(1);

    expect(() => setup('b'.repeat(64)).decrypt(encrypted)).toThrow();
    expect(() => setup().decrypt(changed)).toThrow();
  });

  it('reads back a value, or null and one warning with another key', () => {
    const warn = vi
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const encrypted = setup().encryptJson({ text: 'hello' });
    const other = setup('b'.repeat(64));

    expect(setup().decryptJson(encrypted)).toEqual({ text: 'hello' });
    expect(warn).not.toHaveBeenCalled();
    expect(other.decryptJson(encrypted)).toBeNull();
    expect(other.decryptJson(encrypted)).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
