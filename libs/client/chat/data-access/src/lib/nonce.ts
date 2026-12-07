// * crypto.randomUUID is missing on plain HTTP, which self-hosted servers may use
export function createNonce(): string {
  const values = crypto.getRandomValues(new Uint32Array(4));

  return Array.from(values, (value) => value.toString(36)).join('-');
}
