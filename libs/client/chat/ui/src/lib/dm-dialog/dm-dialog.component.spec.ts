import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';

import { Observable, of, throwError } from 'rxjs';

import { ChannelExceptionKeys, DmChannel } from '@chatjar/infra';

import { DmService } from '@chatjar/client/chat/data-access';
import { I18nService } from '@chatjar/client/i18n/data-access';

import { DmDialogComponent } from './dm-dialog.component';

const DM = { id: 'dm-1', type: 'dm' } as DmChannel;

const setup = async () => {
  // * jsdom can't open dialogs
  HTMLDialogElement.prototype.showModal = vi.fn();
  const dmService = { open: vi.fn((): Observable<DmChannel> => of(DM)) };

  TestBed.configureTestingModule({
    providers: [
      { provide: DmService, useValue: dmService },
      { provide: I18nService, useValue: { translate: (key: string) => key } },
    ],
  });

  const fixture = TestBed.createComponent(DmDialogComponent);
  const opened = vi.fn();
  fixture.componentInstance.opened.subscribe(opened);
  await fixture.whenStable();

  const element: HTMLElement = fixture.nativeElement;
  const open = async (username: string) => {
    (element.querySelector('input') as HTMLInputElement).value = username;
    element.querySelector<HTMLElement>('form button')?.click();
    await fixture.whenStable();
  };

  return { element, open, opened, dmService };
};

describe('DmDialogComponent', () => {
  it('opens a DM with the typed username', async () => {
    const { open, opened, dmService } = await setup();

    await open('nino');

    expect(dmService.open).toHaveBeenCalledWith({ username: 'nino' });
    expect(opened).toHaveBeenCalledWith(DM);
  });

  it('says when nobody has the username', async () => {
    const { element, open, opened, dmService } = await setup();
    dmService.open.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 404,
            error: { errorKeys: [ChannelExceptionKeys.UserNotFound] },
          }),
      ),
    );

    await open('nobody');

    expect(element.querySelector('[role=alert]')?.textContent).toBe(
      ChannelExceptionKeys.UserNotFound,
    );
    expect(opened).not.toHaveBeenCalled();
  });
});
