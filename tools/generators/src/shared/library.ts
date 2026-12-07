import {
  generateFiles,
  joinPathFragments,
  names,
  offsetFromRoot,
  type Tree,
} from '@nx/devkit';

export type LibraryScope = 'client' | 'server';

export interface LibraryGeneratorSchema<Type extends string = string> {
  name: string;
  type: Type;
  subname?: string;
  tags?: string;
  skipFormat?: boolean;
}

export interface Library {
  type: string;
  projectName: string;
  projectRoot: string;
  importPath: string;
  tags: string[];
  fileName: string;
  className: string;
  propertyName: string;
  constantName: string;
}

export function normalizeLibrary(
  scope: LibraryScope,
  { name, type, subname, tags }: LibraryGeneratorSchema,
): Library {
  const path = [scope, name, type, subname]
    .filter((segment) => segment !== undefined)
    .map((segment) => names(segment).fileName);
  const { fileName, className, propertyName, constantName } = names(
    subname ?? name,
  );

  return {
    type,
    projectName: path.join('-'),
    projectRoot: joinPathFragments('libs', ...path),
    importPath: `@chatjar/${path.join('/')}`,
    tags: [
      `scope:${scope}`,
      `type:${type}`,
      ...(tags?.split(',').map((tag) => tag.trim()) ?? []),
    ].filter(Boolean),
    fileName,
    className,
    propertyName,
    constantName,
  };
}

export function replaceLibraryFiles(
  tree: Tree,
  templatesRoot: string,
  library: Library,
): void {
  tree.delete(joinPathFragments(library.projectRoot, 'src/lib'));

  for (const templates of ['common', library.type]) {
    generateFiles(
      tree,
      joinPathFragments(templatesRoot, templates),
      library.projectRoot,
      {
        ...library,
        offsetFromRoot: offsetFromRoot(library.projectRoot),
        template: '',
      },
    );
  }
}
