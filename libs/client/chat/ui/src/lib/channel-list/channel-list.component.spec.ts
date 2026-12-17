import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { ListedChannel } from '@chatjar/client/chat/data-access';
import { I18nService } from '@chatjar/client/i18n/data-access';

import { ChannelListComponent } from './channel-list.component';

const buildChannel = (id: string, changes: Partial<ListedChannel> = {}) =>
  ({
    id,
    type: 'room',
    title: id,
    isMain: false,
    isUnread: false,
    ...changes,
  }) as ListedChannel;

const setup = async (channels: ListedChannel[], currentId: string) => {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: I18nService, useValue: { translate: (key: string) => key } },
    ],
  });

  const fixture = TestBed.createComponent(ChannelListComponent);
  fixture.componentRef.setInput('channels', channels);
  fixture.componentRef.setInput('currentId', currentId);
  await fixture.whenStable();

  return [...(fixture.nativeElement as HTMLElement).querySelectorAll('a')].map(
    (link) => ({
      href: link.getAttribute('href'),
      isCurrent: link.ariaCurrent ?? link.getAttribute('aria-current'),
      isUnread: !!link.querySelector('.channel__unread'),
      icon: link.querySelector('use')?.getAttribute('href'),
    }),
  );
};

describe('ChannelListComponent', () => {
  it('links to every channel and marks the open one', async () => {
    const links = await setup(
      [
        buildChannel('main', { isMain: true }),
        buildChannel('random', { isRestricted: true }),
        buildChannel('nino', { type: 'dm' }),
      ],
      'random',
    );

    expect(links).toEqual([
      { href: '/chat', isCurrent: null, isUnread: false, icon: undefined },
      {
        href: '/chat/random',
        isCurrent: 'page',
        isUnread: false,
        icon: '/icons/lock.svg#root',
      },
      {
        href: '/chat/nino',
        isCurrent: null,
        isUnread: false,
        icon: '/icons/user.svg#root',
      },
    ]);
  });

  it('marks unread channels, but never the open one', async () => {
    const links = await setup(
      [
        buildChannel('main', { isMain: true, isUnread: true }),
        buildChannel('random', { isUnread: true }),
      ],
      'main',
    );

    expect(links.map(({ isUnread }) => isUnread)).toEqual([false, true]);
  });
});
