import { readJson, readProjectConfiguration, type Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';

import { angularLibraryGenerator } from './index.ts';
import schema from './schema.json' with { type: 'json' };
import { ANGULAR_LIBRARY_TYPES } from './schema.ts';

describe('angularLibraryGenerator', () => {
  let tree: Tree;

  beforeEach(() => {
    tree = createTreeWithEmptyWorkspace({ layout: 'apps-libs' });
  });

  it('should offer every type in the schema', () => {
    expect(schema.properties.type.enum).toEqual([...ANGULAR_LIBRARY_TYPES]);
  });

  it.each(ANGULAR_LIBRARY_TYPES)('should create a %s library', async (type) => {
    await angularLibraryGenerator(tree, {
      name: 'chat',
      type,
      skipFormat: true,
    });

    const root = `libs/client/chat/${type}`;
    const { paths } = readJson(tree, 'tsconfig.base.json').compilerOptions;

    expect(readProjectConfiguration(tree, `client-chat-${type}`).tags).toEqual([
      'scope:client',
      `type:${type}`,
    ]);
    expect(paths[`@chatjar/client/chat/${type}`][0]).toContain(
      `${root}/src/index.ts`,
    );
    expect(tree.read(`${root}/eslint.config.mjs`, 'utf-8')).toContain(
      `prefix: 'cj'`,
    );
    expect(tree.read(`${root}/vite.config.mts`, 'utf-8')).toContain(
      'passWithNoTests: true',
    );
  });

  it('should create OnPush components with the cj prefix', async () => {
    await angularLibraryGenerator(tree, {
      name: 'infra',
      type: 'ui',
      subname: 'card',
      skipFormat: true,
    });

    const component = tree.read(
      'libs/client/infra/ui/card/src/lib/card.component.ts',
      'utf-8',
    );

    expect(component).toContain(`selector: 'cj-card'`);
    expect(component).toContain('ChangeDetectionStrategy.OnPush');
  });
});
