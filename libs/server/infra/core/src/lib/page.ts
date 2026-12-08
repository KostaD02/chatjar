import { Page } from '@chatjar/infra';

// * Expects one document more than fits on the page, to know if there are others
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
