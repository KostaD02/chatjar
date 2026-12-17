import { EnvironmentService } from '@chatjar/server/infra/core';

import {
  AddressPolicy,
  isPublicAddress,
  PrivateAddressError,
  publicLookup,
} from './address-policy.service';

const policy = new AddressPolicy({
  get: () => 'my-bot, 10.0.0.5',
} as unknown as EnvironmentService);

describe('isPublicAddress', () => {
  it.each(['1.1.1.1', '172.15.0.1', '172.32.0.1', '2606:4700::1111'])(
    'allows %s',
    (address) => expect(isPublicAddress(address)).toBe(true),
  );

  it.each([
    '0.0.0.0',
    '10.1.2.3',
    '100.64.0.1',
    '127.0.0.1',
    '169.254.169.254',
    '172.16.0.1',
    '172.31.255.255',
    '192.168.1.1',
    '224.0.0.1',
    '255.255.255.255',
    '::',
    '::1',
    '::ffff:127.0.0.1',
    '64:ff9b::7f00:1',
    '2002:7f00:1::',
    'fc00::1',
    'fe80::1',
  ])('blocks %s', (address) => expect(isPublicAddress(address)).toBe(false));
});

describe('publicLookup', () => {
  it('refuses a name that points to a private address', async () => {
    const error = await new Promise((resolve) =>
      publicLookup('localhost', { all: true }, resolve),
    );

    expect(error).toBeInstanceOf(PrivateAddressError);
  });
});

describe('AddressPolicy', () => {
  it.each([
    'http://127.0.0.1/',
    'http://2130706433/',
    'http://0x7f.1/',
    'http://[::1]/',
    'http://[::ffff:127.0.0.1]/',
  ])('finds the private address in %s', (url) =>
    expect(policy.isPrivate(new URL(url))).toBe(true),
  );

  it('trusts the hosts from the environment', () => {
    expect(policy.isTrustedHost(new URL('http://MY-BOT:8080/hook'))).toBe(true);
    expect(policy.isTrustedHost(new URL('http://other/hook'))).toBe(false);
    expect(policy.isPrivate(new URL('http://10.0.0.5/'))).toBe(false);
    expect(policy.isPrivate(new URL('http://10.0.0.6/'))).toBe(true);
  });
});
