import { EncryptionService } from './encryption.service';
import { EnvironmentService } from './environment.service';

const setup = (key = 'a'.repeat(64)) =>
  new EncryptionService({ get: () => key } as unknown as EnvironmentService);

describe('EncryptionService', () => {
  it('reads back what it encrypted', () => {
    const service = setup();
    const encrypted = service.encrypt('secret');

    expect(encrypted).not.toContain('secret');
    expect(service.encrypt('secret')).not.toBe(encrypted);
    expect(service.decrypt(encrypted)).toBe('secret');
  });

  it('refuses another key and changed text', () => {
    const encrypted = setup().encrypt('secret');
    const changed = (encrypted[0] === 'A' ? 'B' : 'A') + encrypted.slice(1);

    expect(() => setup('b'.repeat(64)).decrypt(encrypted)).toThrow();
    expect(() => setup().decrypt(changed)).toThrow();
  });
});
