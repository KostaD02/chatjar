import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { ExceptionStatusKeys, ReceivedMessage } from '@chatjar/infra';

import { MenuComponent } from '@chatjar/client/infra/ui';

import { OutgoingMessage } from '@chatjar/client/chat/data-access';
import { I18nService } from '@chatjar/client/i18n/data-access';

import { MessageListComponent } from './message-list.component';

const OUTGOING: OutgoingMessage = {
  nonce: 'nonce-1',
  authorId: 'otter',
  channelId: 'channel-1',
  text: 'on its way',
  image: null,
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

const USER = { kind: 'user' as const, id: 'user-1', name: 'nino' };
const MESSAGES = [
  buildMessage(1, 'otter', 0),
  buildMessage(2, 'bison', 1),
  { ...buildMessage(3, 'nino', 2), author: USER },
];

const OWN = ['edit', 'delete'];

const getActions = (component: MessageListComponent) =>
  component.rows().map(({ actions }) => actions.map(({ id }) => id));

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

  const menus = () =>
    fixture.debugElement
      .queryAll(By.directive(MenuComponent))
      .map(
        ({ componentInstance }) => componentInstance as MenuComponent<string>,
      );

  return {
    fixture,
    component: fixture.componentInstance,
    element,
    texts,
    menus,
  };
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

  it('shows images with their text, sent or not', async () => {
    Object.assign(URL, {
      createObjectURL: () => 'blob:picture',
      revokeObjectURL: vi.fn(),
    });
    const size = { width: 640, height: 480 };
    const { element, texts, component } = await setup({
      messages: [
        {
          ...buildMessage(1, 'otter', 0),
          channelId: 'channel-1',
          kind: 'image',
          content: { text: 'look', type: 'image/png', ...size },
        },
      ],
      outbox: [{ ...OUTGOING, text: '', image: { blob: new Blob(), ...size } }],
    });
    const sources = [...element.querySelectorAll('img')].map((image) =>
      image.getAttribute('src'),
    );

    expect(sources).toEqual([
      '/api/channels/channel-1/messages/message-1/image',
      'blob:picture',
    ]);
    expect(texts('.message__text')).toEqual(['look']);
    expect(getActions(component)).toEqual([OWN]);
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

  it('formats messages, also while they are being sent', async () => {
    const { element } = await setup({
      messages: [
        { ...buildMessage(1, 'otter', 0), content: { text: '**sent**' } },
      ],
      outbox: [{ ...OUTGOING, text: '**sending**' }],
    });

    expect(
      [...element.querySelectorAll('strong:not(.message__author)')].map(
        ({ textContent }) => textContent,
      ),
    ).toEqual(['sent', 'sending']);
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
    [false, false, [OWN, ['report'], ['report']]],
    [true, false, [OWN, ['report'], ['message', 'report']]],
    [true, true, [OWN, ['moderate'], ['message', 'moderate']]],
  ])(
    'offers only what this person can do with a message (%s, %s)',
    async (canMessage, canModerate, actions) => {
      const { component } = await setup({
        messages: MESSAGES,
        canMessage,
        canModerate,
      });

      expect(getActions(component)).toEqual(actions);
    },
  );

  it('only edits text, and only where writing is possible', async () => {
    const own = buildMessage(1, 'otter', 0);
    const unknown = { ...own, id: 'message-2', kind: 'unsupported' } as object;
    const { fixture, component } = await setup({ messages: [own, unknown] });

    expect(getActions(component)).toEqual([OWN, ['delete']]);

    fixture.componentRef.setInput('canEdit', false);
    await fixture.whenStable();

    expect(getActions(component)).toEqual([['delete'], ['delete']]);
  });

  it('says when a message was edited, also within a group', async () => {
    const { texts } = await setup({
      messages: [
        buildMessage(1, 'otter', 0),
        {
          ...buildMessage(2, 'otter', 1),
          editedAt: new Date(2026, 0, 1, 13).toISOString(),
        },
        buildMessage(3, 'otter', 2),
      ],
    });

    expect(texts('.message__header')).toHaveLength(2);
    expect(texts('span.message__time')).toEqual(['ui.chat.edited']);
  });

  it('tells what was chosen in the menu of a message', async () => {
    const { component, menus } = await setup({
      messages: MESSAGES,
      canMessage: true,
    });
    const selected = vi.fn();
    const authorSelected = vi.fn();
    const edit = vi.fn();
    const remove = vi.fn();
    component.selected.subscribe(selected);
    component.authorSelected.subscribe(authorSelected);
    component.edit.subscribe(edit);
    component.delete.subscribe(remove);

    menus()[0].selected.emit('edit');
    menus()[0].selected.emit('delete');

    expect(edit).toHaveBeenCalledWith(MESSAGES[0]);
    expect(remove).toHaveBeenCalledWith(MESSAGES[0]);
    expect(selected).not.toHaveBeenCalled();

    menus()[2].selected.emit('report');

    expect(selected).toHaveBeenCalledWith(MESSAGES[2]);
    expect(authorSelected).not.toHaveBeenCalled();

    menus()[2].selected.emit('message');

    expect(selected).toHaveBeenCalledOnce();
    expect(authorSelected).toHaveBeenCalledWith(USER);
  });

  it('lets a user write to other users by their name', async () => {
    const { component, element, texts } = await setup({
      messages: MESSAGES,
      canMessage: true,
    });
    const authorSelected = vi.fn();
    component.authorSelected.subscribe(authorSelected);

    element.querySelector<HTMLElement>('.message__author--link')?.click();

    expect(texts('.message__author--link')).toEqual(['nino']);
    expect(authorSelected).toHaveBeenCalledWith(USER);
  });

  it('marks bots and anonymous people', async () => {
    const bot = { kind: 'bot' as const, id: 'bot-1', name: 'echo_bot' };
    const { texts } = await setup({
      messages: [
        buildMessage(1, 'otter', 0),
        { ...buildMessage(2, 'echo_bot', 1), author: bot },
        { ...buildMessage(3, 'nino', 2), author: USER },
      ],
    });

    expect(texts('.kd-chip')).toEqual(['ui.chat.anonymous', 'ui.bots.bot']);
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
