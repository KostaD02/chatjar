import { join } from 'node:path';

import { formatFiles, type Tree } from '@nx/devkit';
import { libraryGenerator } from '@nx/nest';

import { normalizeLibrary, replaceLibraryFiles } from '../shared/library.ts';
import type { NestLibraryGeneratorSchema } from './schema.ts';

export async function nestLibraryGenerator(
  tree: Tree,
  options: NestLibraryGeneratorSchema,
): Promise<void> {
  const library = normalizeLibrary('server', options);

  await libraryGenerator(tree, {
    name: library.projectName,
    directory: library.projectRoot,
    importPath: library.importPath,
    tags: library.tags.join(','),
    linter: 'eslint',
    unitTestRunner: 'vitest',
    strict: true,
    useProjectJson: true,
    skipFormat: true,
  });

  replaceLibraryFiles(tree, join(import.meta.dirname, 'files'), library);

  if (!options.skipFormat) {
    await formatFiles(tree);
  }
}

export default nestLibraryGenerator;
