import { request as requestHttp } from 'node:http';
import { request as requestHttps } from 'node:https';

import { Injectable } from '@nestjs/common';

import { WebhookFailure } from '@chatjar/infra';

import {
  AddressPolicy,
  PrivateAddressError,
  publicLookup,
} from './address-policy.service';
import { createSignedHeaders } from './signature';

const TIMEOUT_MS = 10 * 1000;

export type SendFailure = Pick<WebhookFailure, 'reason' | 'statusCode'>;

export interface SignedEvent {
  url: string;
  secret: string;
  eventId: string;
  body: string;
}

@Injectable()
export class WebhookSender {
  constructor(private readonly addressPolicy: AddressPolicy) {}

  // * Returns null when the receiver took it. Redirects count as a failure
  async send(event: SignedEvent): Promise<SendFailure | null> {
    const url = new URL(event.url);

    if (this.addressPolicy.isPrivate(url)) {
      return { reason: 'private_address', statusCode: null };
    }

    try {
      const statusCode = await this.post(url, event);

      return statusCode >= 200 && statusCode < 300
        ? null
        : { reason: 'status', statusCode };
    } catch (error) {
      return { reason: this.getReason(error), statusCode: null };
    }
  }

  private post(
    url: URL,
    { secret, eventId, body }: SignedEvent,
  ): Promise<number> {
    const request = url.protocol === 'https:' ? requestHttps : requestHttp;

    return new Promise((resolve, reject) =>
      request(
        url,
        {
          method: 'POST',
          agent: false,
          signal: AbortSignal.timeout(TIMEOUT_MS),
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(body),
            'User-Agent': 'Chatjar-Webhooks/1',
            ...createSignedHeaders(secret, eventId, body),
          },
          ...(!this.addressPolicy.isTrustedHost(url) && {
            lookup: publicLookup,
          }),
        },
        (response) => {
          resolve(response.statusCode ?? 0);
          response.on('error', () => undefined).destroy();
        },
      )
        .on('error', reject)
        .end(body),
    );
  }

  private getReason(error: unknown): SendFailure['reason'] {
    if (error instanceof PrivateAddressError) {
      return 'private_address';
    }

    return error instanceof Error &&
      (error.name === 'TimeoutError' || error.name === 'AbortError')
      ? 'timeout'
      : 'unreachable';
  }
}
