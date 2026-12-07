import type { LibraryGeneratorSchema } from '../shared/library.ts';

export const NEST_LIBRARY_TYPES = [
  'feature',
  'domain',
  'data-access',
  'core',
  'types',
  'util',
] as const;

export type NestLibraryGeneratorSchema = LibraryGeneratorSchema<
  (typeof NEST_LIBRARY_TYPES)[number]
>;
