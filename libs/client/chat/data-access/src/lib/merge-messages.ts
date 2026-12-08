import { ReceivedMessage } from '@chatjar/infra';

export function mergeMessages(
  current: readonly ReceivedMessage[],
  incoming: readonly ReceivedMessage[],
): ReceivedMessage[] {
  const bySeq = new Map(
    [...current, ...incoming].map((message) => [message.seq, message]),
  );

  return [...bySeq.values()].sort((a, b) => a.seq - b.seq);
}

export function isContinuedBy(
  current: readonly ReceivedMessage[],
  [first]: readonly ReceivedMessage[],
): boolean {
  return (
    !!first &&
    current.some(({ seq }) => seq === first.seq || seq === first.seq - 1)
  );
}
