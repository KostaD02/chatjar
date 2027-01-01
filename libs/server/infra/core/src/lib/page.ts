import { Page } from '@chatjar/infra';

export function toPage<D, T>(
  documents: D[],
  size: number,
  toItem: (document: D) => T,
): Page<T> {
  return {
    items: documents.slice(0, size).map((document) => toItem(document)),
    hasMore: documents.length > size,
  };
}
