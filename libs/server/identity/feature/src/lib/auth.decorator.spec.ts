import { GUARDS_METADATA } from '@nestjs/common/constants';

import { ActorGuard } from './actor.guard';
import { AdminGuard } from './admin.guard';
import { Auth } from './auth.decorator';
import { UserGuard } from './user.guard';

describe('Auth', () => {
  it.each([
    ['guest', ActorGuard],
    ['user', UserGuard],
    ['admin', AdminGuard],
  ] as const)('protects %s routes', (role, guard) => {
    @Auth(role)
    class TestController {
      @Auth(role)
      load(): void {
        return;
      }
    }

    expect(Reflect.getMetadata(GUARDS_METADATA, TestController)).toEqual([
      guard,
    ]);
    expect(
      Reflect.getMetadata(GUARDS_METADATA, TestController.prototype.load),
    ).toEqual([guard]);
  });
});
