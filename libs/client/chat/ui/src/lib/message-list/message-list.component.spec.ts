import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ExceptionStatusKeys, ReceivedMessage } from '@chatjar/infra';

import { OutgoingMessage } from '@chatjar/client/chat/data-access';
import { I18nService } from '@chatjar/client/i18n/data-access';

import { MessageListComponent } from './message-list.component';

const OUTGOING: OutgoingMessage = {
  nonce: 'nonce-1',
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

  return { component: fixture.componentInstance, element, texts };
};

describe('MessageListComponent', () => {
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

  it('lets only an admin moderate a message', async () => {
    const messages = [buildMessage(1, 'otter', 0)];
    const guest = await setup({ messages });

    expect(guest.element.querySelector('.message__moderate')).toBeNull();

    TestBed.resetTestingModule();
    const admin = await setup({ messages, canModerate: true });
    const moderate = vi.fn();
    admin.component.moderate.subscribe(moderate);
    admin.element.querySelector<HTMLElement>('.message__moderate')?.click();

    expect(moderate).toHaveBeenCalledWith(messages[0]);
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
