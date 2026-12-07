import { normalizeLibrary } from './library.ts';

describe('normalizeLibrary', () => {
  it('should build names, path, alias and tags from the domain and type', () => {
    expect(
      normalizeLibrary('server', { name: 'directMessages', type: 'domain' }),
    ).toEqual({
      type: 'domain',
      projectName: 'server-direct-messages-domain',
      projectRoot: 'libs/server/direct-messages/domain',
      importPath: '@chatjar/server/direct-messages/domain',
      tags: ['scope:server', 'type:domain'],
      fileName: 'direct-messages',
      className: 'DirectMessages',
      propertyName: 'directMessages',
      constantName: 'DIRECT_MESSAGES',
    });
  });

  it('should nest the subname under the type and name files after it', () => {
    const library = normalizeLibrary('client', {
      name: 'infra',
      type: 'ui',
      subname: 'card',
    });

    expect(library.projectRoot).toBe('libs/client/infra/ui/card');
    expect(library.importPath).toBe('@chatjar/client/infra/ui/card');
    expect(library.className).toBe('Card');
  });

  it('should append extra tags and ignore empty ones', () => {
    const { tags } = normalizeLibrary('client', {
      name: 'chat',
      type: 'util',
      tags: 'a, b,',
    });

    expect(tags).toEqual(['scope:client', 'type:util', 'a', 'b']);
  });
});
