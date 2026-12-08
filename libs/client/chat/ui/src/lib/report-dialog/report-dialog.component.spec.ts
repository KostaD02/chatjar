import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';

import { of, throwError } from 'rxjs';

import { MessageExceptionKeys, ReceivedMessage } from '@chatjar/infra';

import { ReportService } from '@chatjar/client/chat/data-access';
import { I18nService } from '@chatjar/client/i18n/data-access';

import { ReportDialogComponent } from './report-dialog.component';

const MESSAGE = { id: 'message-1', author: { name: 'nino' } };

const setup = async () => {
  // * jsdom can't open dialogs
  HTMLDialogElement.prototype.showModal = vi.fn();
  const reportService = { report: vi.fn(() => of(undefined)) };

  TestBed.configureTestingModule({
    providers: [
      { provide: ReportService, useValue: reportService },
      { provide: I18nService, useValue: { translate: (key: string) => key } },
    ],
  });

  const fixture = TestBed.createComponent(ReportDialogComponent);
  fixture.componentRef.setInput('message', MESSAGE as ReceivedMessage);
  await fixture.whenStable();

  const element: HTMLElement = fixture.nativeElement;
  const send = async (reason: string) => {
    const textarea = element.querySelector('textarea') as HTMLTextAreaElement;
    textarea.value = reason;
    element.querySelector<HTMLElement>('.kd-btn--danger')?.click();
    await fixture.whenStable();
  };
  const read = (role: string) =>
    element.querySelector(`[role=${role}]`)?.textContent?.trim();

  return { element, send, read, reportService };
};

describe('ReportDialogComponent', () => {
  it('sends the report once and says thanks', async () => {
    const { element, send, read, reportService } = await setup();

    await send('spam');

    expect(reportService.report).toHaveBeenCalledWith('message-1', {
      reason: 'spam',
    });
    expect(read('status')).toBe('ui.report.done');
    expect(element.querySelector('.kd-btn--danger')).toBeNull();
  });

  it('keeps the reason when sending fails', async () => {
    const { element, send, read, reportService } = await setup();
    reportService.report.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 404,
            error: { errorKeys: [MessageExceptionKeys.Deleted] },
          }),
      ),
    );

    await send('spam');

    expect(read('alert')).toBe(MessageExceptionKeys.Deleted);
    expect(element.querySelector('textarea')?.value).toBe('spam');
  });
});
