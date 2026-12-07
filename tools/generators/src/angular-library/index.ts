import { join } from 'node:path';

import { libraryGenerator } from '@nx/angular/generators';
import { formatFiles, type Tree } from '@nx/devkit';

import { normalizeLibrary, replaceLibraryFiles } from '../shared/library.ts';
import type { AngularLibraryGeneratorSchema } from './schema.ts';

export async function angularLibraryGenerator(
  tree: Tree,
  options: AngularLibraryGeneratorSchema,
): Promise<void> {
  const library = normalizeLibrary('client', options);

  await libraryGenerator(tree, {
    name: library.projectName,
    directory: library.projectRoot,
    importPath: library.importPath,
    tags: library.tags.join(','),
    prefix: 'cj',
    style: 'scss',
    linter: 'eslint',
    strict: true,
    standalone: true,
    skipTests: true,
    skipPackageJson: true,
    skipFormat: true,
  });

  replaceLibraryFiles(tree, join(import.meta.dirname, 'files'), library);

  if (!options.skipFormat) {
    await formatFiles(tree);
  }
}

export default angularLibraryGenerator;
