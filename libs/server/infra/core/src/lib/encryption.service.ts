import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

import { Injectable } from '@nestjs/common';

import { EnvironmentService } from './environment.service';

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const TAG_BYTES = 16;

@Injectable()
export class EncryptionService {
  constructor(private readonly env: EnvironmentService) {}

  encrypt(text: string): string {
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv(ALGORITHM, this.getKey(), iv);
    const encrypted = [cipher.update(text, 'utf8'), cipher.final()];

    return Buffer.concat([iv, cipher.getAuthTag(), ...encrypted]).toString(
      'base64url',
    );
  }

  decrypt(encrypted: string): string {
    const bytes = Buffer.from(encrypted, 'base64url');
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
    ]).toString('utf8');
  }

  private getKey(): Buffer {
    return Buffer.from(this.env.get('ENCRYPTION_KEY'), 'hex');
  }
}
