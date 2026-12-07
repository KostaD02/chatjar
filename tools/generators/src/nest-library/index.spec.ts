import { readJson, readProjectConfiguration, type Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';

import { nestLibraryGenerator } from './index.ts';
import schema from './schema.json' with { type: 'json' };
import { NEST_LIBRARY_TYPES } from './schema.ts';

describe('nestLibraryGenerator', () => {
  let tree: Tree;

  beforeEach(() => {
    tree = createTreeWithEmptyWorkspace({ layout: 'apps-libs' });
  });

  it('should offer every type in the schema', () => {
    expect(schema.properties.type.enum).toEqual([...NEST_LIBRARY_TYPES]);
  });

  it.each(NEST_LIBRARY_TYPES)('should create a %s library', async (type) => {
    await nestLibraryGenerator(tree, { name: 'chat', type, skipFormat: true });

    const root = `libs/server/chat/${type}`;
    const { paths } = readJson(tree, 'tsconfig.base.json').compilerOptions;

    expect(readProjectConfiguration(tree, `server-chat-${type}`).tags).toEqual([
      'scope:server',
      `type:${type}`,
    ]);
    expect(paths[`@chatjar/server/chat/${type}`][0]).toContain(
      `${root}/src/index.ts`,
    );
    expect(tree.exists(`${root}/eslint.config.mjs`)).toBe(true);
    expect(tree.exists(`${root}/vitest.config.mts`)).toBe(true);
    expect(
      readJson(tree, `${root}/tsconfig.json`).compilerOptions.module,
    ).toBeUndefined();
  });

  it('should register the schema and repository in the domain module', async () => {
    await nestLibraryGenerator(tree, {
      name: 'chat',
      type: 'domain',
      skipFormat: true,
    });

    const module = tree.read(
      'libs/server/chat/domain/src/lib/chat-domain.module.ts',
      'utf-8',
    );

    expect(module).toContain('{ name: ChatEntity.name, schema: ChatSchema }');
    expect(module).toContain('exports: [ChatRepository]');
  });
});
