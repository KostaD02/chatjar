import { lookup, LookupAddress, LookupOptions } from 'node:dns';
import { BlockList, isIP, isIPv4, LookupFunction } from 'node:net';

import { Injectable } from '@nestjs/common';

import { EnvironmentService } from '@chatjar/server/infra/core';

export class PrivateAddressError extends Error {}

const PRIVATE_IPV4: [string, number][] = [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 3],
];
// * These hide an IPv4 address or are never routed
const SPECIAL_IPV6: [string, number][] = [
  ['2001::', 23],
  ['2001:db8::', 32],
  ['2002::', 16],
  ['3fff::', 20],
];

const blocked = new BlockList();
const globalIpv6 = new BlockList();

PRIVATE_IPV4.forEach(([net, prefix]) => blocked.addSubnet(net, prefix));
SPECIAL_IPV6.forEach(([net, prefix]) => blocked.addSubnet(net, prefix, 'ipv6'));
globalIpv6.addSubnet('2000::', 3, 'ipv6');

export function isPublicAddress(address: string): boolean {
  return isIPv4(address)
    ? !blocked.check(address)
    : globalIpv6.check(address, 'ipv6') && !blocked.check(address, 'ipv6');
}

// * Checks the address that is really connected to, so DNS can't change it later
export const publicLookup: LookupFunction = (
  hostname: string,
  options: LookupOptions,
  callback,
) =>
  lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) {
      callback(error, []);
      return;
    }

    const allowed: LookupAddress[] = addresses.filter(({ address }) =>
      isPublicAddress(address),
    );

    if (!allowed.length) {
      callback(new PrivateAddressError(hostname), []);
    } else if (options.all) {
      callback(null, allowed);
    } else {
      callback(null, allowed[0].address, allowed[0].family);
    }
  });

@Injectable()
export class AddressPolicy {
  constructor(private readonly env: EnvironmentService) {}

  isTrustedHost({ hostname }: URL): boolean {
    return this.env
      .get('WEBHOOK_ALLOWED_HOSTS')
      .split(',')
      .some((host) => host.trim().toLowerCase() === hostname);
  }

  // * Names are checked again when connecting, but a plain IP never is
  isPrivate(url: URL): boolean {
    const address = url.hostname.replace(/^\[|\]$/g, '');

    return (
      !this.isTrustedHost(url) && !!isIP(address) && !isPublicAddress(address)
    );
  }
}
