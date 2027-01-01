import { TestBed } from '@angular/core/testing';

import { of, throwError } from 'rxjs';

import { ExceptionStatusKeys, ReceivedMessage } from '@chatjar/infra';

import { ChatService } from '@chatjar/client/chat/data-access';
import { I18nService } from '@chatjar/client/i18n/data-access';

import { DeleteDialogComponent } from './delete-dialog.component';

const MESSAGE = { id: 'message-1' } as ReceivedMessage;

const setup = async () => {
  HTMLDialogElement.prototype.showModal = vi.fn();
  const chatService = { delete: vi.fn(() => of(undefined)) };

  TestBed.configureTestingModule({
    providers: [
      { provide: ChatService, useValue: chatService },
      { provide: I18nService, useValue: { translate: (key: string) => key } },
    ],
  });

  const fixture = TestBed.createComponent(DeleteDialogComponent);
  const closed = vi.fn();
  fixture.componentInstance.closed.subscribe(closed);
  fixture.componentRef.setInput('message', MESSAGE);
  await fixture.whenStable();

  const element: HTMLElement = fixture.nativeElement;
  const confirm = async () => {
    element.querySelector<HTMLElement>('.kd-btn--danger')?.click();
    await fixture.whenStable();
  };

  return { element, confirm, closed, chatService };
};

describe('DeleteDialogComponent', () => {
  it('deletes the message once confirmed', async () => {
    const { confirm, closed, chatService } = await setup();

    expect(chatService.delete).not.toHaveBeenCalled();

    await confirm();

    expect(chatService.delete).toHaveBeenCalledWith(MESSAGE);
    expect(closed).toHaveBeenCalledOnce();
  });

  it('stays open when deleting fails', async () => {
    const { element, confirm, closed, chatService } = await setup();
    chatService.delete.mockReturnValue(throwError(() => new Error('boom')));

    await confirm();

    expect(element.querySelector('[role=alert]')?.textContent).toBe(
      ExceptionStatusKeys.InternalServerError,
    );
    expect(closed).not.toHaveBeenCalled();
  });
});
