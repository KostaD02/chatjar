import { UserRepository } from '@chatjar/server/identity/domain';

import { UserService } from './user.service';

const setup = (length: number) => {
  const findPage = vi.fn().mockResolvedValue(
    Array.from({ length }, (_, i) => ({
      id: `user-${i}`,
      username: `nino_${i}`,
      role: 'user',
      needsSetup: false,
      createdAt: new Date('2026-01-01'),
    })),
  );

  return {
    service: new UserService({ findPage } as unknown as UserRepository),
    findPage,
  };
};

describe('UserService', () => {
  it('lists only what an admin needs', async () => {
    const { service, findPage } = setup(1);

    expect(await service.list('nino', 'user-9')).toEqual({
      items: [
        {
          id: 'user-0',
          username: 'nino_0',
          role: 'user',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      hasMore: false,
    });
    expect(findPage).toHaveBeenCalledWith('nino', 51, 'user-9');
  });

  it('reports that more users exist', async () => {
    const { service } = setup(51);

    const { items, hasMore } = await service.list();

    expect(items).toHaveLength(50);
    expect(hasMore).toBe(true);
  });
});
