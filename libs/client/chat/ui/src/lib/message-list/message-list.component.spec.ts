import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ExceptionStatusKeys, ReceivedMessage } from '@chatjar/infra';

import { OutgoingMessage } from '@chatjar/client/chat/data-access';
import { I18nService } from '@chatjar/client/i18n/data-access';

import { MessageListComponent } from './message-list.component';

const OUTGOING: OutgoingMessage = {
  nonce: 'nonce-1',
  authorId: 'otter',
  channelId: 'channel-1',
  text: 'on its way',
  errorKey: null,
};

const buildMessage = (seq: number, author: string, minute: number) =>
  ({
    id: `message-${seq}`,
    seq,
    kind: 'text',
    author: { kind: 'guest', id: author, name: author },
    content: { text: `text ${seq}` },
    createdAt: new Date(2026, 0, 1, 12, minute).toISOString(),
  }) as ReceivedMessage;

const setup = async (inputs: Record<string, unknown> = {}) => {
  TestBed.configureTestingModule({
    providers: [
      {
        provide: I18nService,
        useValue: { locale: signal('en'), translate: (key: string) => key },
      },
    ],
  });

  const fixture = TestBed.createComponent(MessageListComponent);
  const defaults = {
    messages: [],
    outbox: [],
    actorId: 'otter',
    isLoaded: true,
    hasMore: false,
    isLoadingOlder: false,
    errorKey: null,
  };

  Object.entries({ ...defaults, ...inputs }).forEach(([name, value]) =>
    fixture.componentRef.setInput(name, value),
  );
  await fixture.whenStable();

  const element: HTMLElement = fixture.nativeElement;
  const texts = (selector: string) =>
    [...element.querySelectorAll(selector)].map((node) =>
      node.textContent?.trim(),
    );

  return { fixture, component: fixture.componentInstance, element, texts };
};

describe('MessageListComponent', () => {
  it('adds the date to messages once their day is over', async () => {
    vi.useFakeTimers({
      now: new Date(2026, 0, 1, 23, 59, 30),
      toFake: ['Date', 'setInterval', 'clearInterval'],
    });
    const { texts, fixture } = await setup({
      messages: [buildMessage(1, 'otter', 5)],
    });
    const [before] = texts('time');

    vi.advanceTimersByTime(60_000);
    await fixture.whenStable();
    const [after] = texts('time');
    vi.useRealTimers();

    expect(before).not.toContain('2026');
    expect(after).toMatch(/26/);
  });

  it('groups messages sent close together by the same author', async () => {
    const { texts } = await setup({
      messages: [
        buildMessage(1, 'otter', 0),
        buildMessage(2, 'otter', 1),
        buildMessage(3, 'bison', 2),
        buildMessage(4, 'bison', 30),
      ],
    });

    expect(texts('.message__text')).toHaveLength(4);
    expect(texts('.message__author')).toEqual(['otter', 'bison', 'bison']);
    expect(texts('.message__author--own')).toEqual(['otter']);
  });

  it('shows a note instead of an unsupported message', async () => {
    const { texts } = await setup({
      messages: [
        { ...buildMessage(1, 'otter', 0), kind: 'unsupported' } as object,
      ],
    });

    expect(texts('.message__text')).toEqual([]);
    expect(texts('.message__unsupported')).toEqual(['ui.chat.unsupported']);
  });

  it('never renders message text as HTML', async () => {
    const message = {
      ...buildMessage(1, 'otter', 0),
      content: { text: '<img src=x>' },
    };
    const { element, texts } = await setup({ messages: [message] });

    expect(element.querySelector('img')).toBeNull();
    expect(texts('.message__text')).toEqual(['<img src=x>']);
  });

  it('asks for older messages', async () => {
    const { component, element } = await setup({ hasMore: true });
    const loadOlder = vi.fn();
    component.loadOlder.subscribe(loadOlder);

    element.querySelector('button')?.click();

    expect(loadOlder).toHaveBeenCalledTimes(1);
  });

  it.each([
    [false, ['ui.report.open']],
    [true, ['ui.admin.moderate', 'ui.admin.moderate']],
  ])(
    'offers to report others or, for an admin, to moderate all (%s)',
    async (canModerate, labels) => {
      const messages = [
        buildMessage(1, 'otter', 0),
        buildMessage(2, 'bison', 1),
      ];
      const { component, element } = await setup({ messages, canModerate });
      const selected = vi.fn();
      component.selected.subscribe(selected);

      const buttons = [
        ...element.querySelectorAll<HTMLElement>('.message__more'),
      ];
      buttons[buttons.length - 1].click();

      expect(
        buttons.map((button) => button.getAttribute('aria-label')),
      ).toEqual(labels);
      expect(selected).toHaveBeenCalledWith(messages[1]);
    },
  );

  it('lets a user write to other users by their name', async () => {
    const user = { kind: 'user' as const, id: 'user-1', name: 'nino' };
    const { component, element, texts } = await setup({
      messages: [
        buildMessage(1, 'otter', 0),
        buildMessage(2, 'bison', 1),
        { ...buildMessage(3, 'nino', 2), author: user },
      ],
      canMessage: true,
    });
    const authorSelected = vi.fn();
    component.authorSelected.subscribe(authorSelected);

    element.querySelector<HTMLElement>('.message__author--link')?.click();

    expect(texts('.message__author--link')).toEqual(['nino']);
    expect(authorSelected).toHaveBeenCalledWith(user);
  });

  it('marks bots', async () => {
    const bot = { kind: 'bot' as const, id: 'bot-1', name: 'echo_bot' };
    const { texts } = await setup({
      messages: [
        buildMessage(1, 'otter', 0),
        { ...buildMessage(2, 'echo_bot', 1), author: bot },
      ],
    });

    expect(texts('.kd-chip')).toEqual(['ui.bots.bot']);
  });

  it('says when there are no messages yet', async () => {
    const { texts } = await setup();

    expect(texts('.message-list__status')).toEqual(['ui.chat.empty']);
  });

  it('offers to retry or remove a refused message only', async () => {
    const refused = {
      ...OUTGOING,
      nonce: 'nonce-2',
      errorKey: ExceptionStatusKeys.TooManyRequests,
    };
    const { component, element, texts } = await setup({
      outbox: [OUTGOING, refused],
    });
    const retry = vi.fn();
    const discard = vi.fn();
    component.retry.subscribe(retry);
    component.discard.subscribe(discard);

    const buttons = element.querySelectorAll<HTMLElement>('.message__action');
    buttons.forEach((button) => button.click());

    expect(texts('.message--outgoing')).toHaveLength(2);
    expect(buttons).toHaveLength(2);
    expect(retry).toHaveBeenCalledWith(refused);
    expect(discard).toHaveBeenCalledWith(refused);
  });
});
