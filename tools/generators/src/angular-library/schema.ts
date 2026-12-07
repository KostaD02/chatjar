import type { LibraryGeneratorSchema } from '../shared/library.ts';

export const ANGULAR_LIBRARY_TYPES = [
  'feature',
  'data-access',
  'ui',
  'core',
  'types',
  'util',
] as const;

export type AngularLibraryGeneratorSchema = LibraryGeneratorSchema<
  (typeof ANGULAR_LIBRARY_TYPES)[number]
>;
