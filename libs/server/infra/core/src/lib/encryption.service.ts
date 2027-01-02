import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

import { Injectable, Logger } from '@nestjs/common';

import { EnvironmentService } from './environment.service';

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const TAG_BYTES = 16;

@Injectable()
export class EncryptionService {
  private readonly logger = new Logger(EncryptionService.name);
  private hasWarned = false;

  constructor(private readonly env: EnvironmentService) {}

  encrypt(text: string): string {
    return this.encryptBytes(Buffer.from(text)).toString('base64url');
  }

  decrypt(encrypted: string): string {
    return this.decryptBytes(Buffer.from(encrypted, 'base64url')).toString();
  }

  encryptBytes(bytes: Buffer): Buffer {
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv(ALGORITHM, this.getKey(), iv);
    const encrypted = [cipher.update(bytes), cipher.final()];

    return Buffer.concat([iv, cipher.getAuthTag(), ...encrypted]);
  }

  decryptBytes(bytes: Buffer): Buffer {
    const tagEnd = IV_BYTES + TAG_BYTES;
    const decipher = createDecipheriv(
      ALGORITHM,
      this.getKey(),
      bytes.subarray(0, IV_BYTES),
      { authTagLength: TAG_BYTES },
    );

    decipher.setAuthTag(bytes.subarray(IV_BYTES, tagEnd));

    return Buffer.concat([
      decipher.update(bytes.subarray(tagEnd)),
      decipher.final(),
    ]);
  }

  encryptJson(value: unknown): string {
    return this.encrypt(JSON.stringify(value));
  }

  decryptJson<T>(encrypted: string): T | null {
    try {
      return JSON.parse(this.decrypt(encrypted)) as T;
    } catch {
      this.warnOnce();

      return null;
    }
  }

  private warnOnce(): void {
    if (!this.hasWarned) {
      this.hasWarned = true;
      this.logger.warn(
        'Some messages were encrypted with another ENCRYPTION_KEY',
      );
    }
  }

  private getKey(): Buffer {
    return Buffer.from(this.env.get('ENCRYPTION_KEY'), 'hex');
  }
}
