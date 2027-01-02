import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { of, throwError } from 'rxjs';

import {
  ActorRef,
  ExceptionStatusKeys,
  ReceivedMessage,
  Report,
} from '@chatjar/infra';

import {
  AdminService,
  ReportCountService,
} from '@chatjar/client/admin/data-access';
import { I18nService } from '@chatjar/client/i18n/data-access';
import { IdentityService } from '@chatjar/client/identity/data-access';

import { ReportsComponent } from './reports.component';

const NINO: ActorRef = { kind: 'user', id: 'user-1', name: 'nino' };
const OTTER: ActorRef = { kind: 'guest', id: 'guest-1', name: 'quiet-otter' };

const buildReport = (id: string, message: object): Report<ReceivedMessage> => ({
  id,
  message: {
    id: `message-of-${id}`,
    author: OTTER,
    createdAt: new Date(2026, 0, 1, 9, 5).toISOString(),
    ...message,
  } as ReceivedMessage,
  entries: [{ reporter: NINO, reason: 'spam' }],
});

const REPORTS = [
  buildReport('report-1', { kind: 'text', content: { text: 'buy this' } }),
  buildReport('report-2', { kind: 'unsupported' }),
];

const IMAGE_REPORT = buildReport('report-3', {
  kind: 'image',
  content: { text: 'look', type: 'image/png', width: 640, height: 480 },
});

const setup = async (reports = REPORTS) => {
  HTMLDialogElement.prototype.showModal = vi.fn();
  const adminService = {
    getReports: () => of({ items: reports, hasMore: false }),
    resolveReport: vi.fn(() => of(undefined)),
  };

  const reportCount = { refresh: vi.fn() };

  TestBed.configureTestingModule({
    providers: [
      { provide: ReportCountService, useValue: reportCount },
      { provide: AdminService, useValue: adminService },
      { provide: IdentityService, useValue: { actor: signal(null) } },
      {
        provide: I18nService,
        useValue: { locale: signal('en-GB'), translate: (key: string) => key },
      },
    ],
  });

  const fixture = TestBed.createComponent(ReportsComponent);
  await fixture.whenStable();

  const element: HTMLElement = fixture.nativeElement;
  const texts = (selector: string) =>
    [...element.querySelectorAll(selector)].map((node) =>
      node.textContent?.trim(),
    );
  const click = async (text: string) => {
    [...element.querySelectorAll('button')]
      .find(({ textContent }) => textContent?.trim() === text)
      ?.click();
    await fixture.whenStable();
  };

  return { element, texts, click, adminService, reportCount };
};

describe('ReportsComponent', () => {
  it('shows what was reported, by whom and why', async () => {
    const { texts } = await setup();

    expect(texts('.admin-list__name')).toEqual(['quiet-otter', 'quiet-otter']);
    expect(texts('.kd-chip')).toEqual([
      'ui.chat.anonymous',
      'ui.chat.anonymous',
    ]);
    expect(texts('.admin-list__note')[0]).toBe('1 Jan 2026, 09:05');
    expect(texts('.admin-list__text')).toEqual([
      'buy this',
      'ui.chat.unsupported',
    ]);
    expect(texts('.admin-list__reporter')).toEqual(['nino', 'nino']);
    expect(texts('.admin-list__reason')).toEqual(['spam', 'spam']);
  });

  it('shows the copy of a reported image', async () => {
    const { element, texts } = await setup([IMAGE_REPORT]);

    expect(element.querySelector('img')?.getAttribute('src')).toBe(
      '/api/admin/reports/report-3/image',
    );
    expect(texts('.admin-list__text')).toEqual(['look']);
  });

  it.each([
    ['ui.admin.moderate', 'quiet-otter', true],
    ['nino', 'nino', false],
  ])('opens the dialog from "%s"', async (text, heading, canDelete) => {
    const { texts, click } = await setup();

    await click(text);

    expect(texts('dialog h2')).toEqual([heading]);
    expect(texts('dialog button').includes('ui.admin.delete_message')).toBe(
      canDelete,
    );
  });

  it('removes a resolved report from the list', async () => {
    const { texts, click, adminService, reportCount } = await setup();

    await click('ui.admin.resolve');

    expect(adminService.resolveReport).toHaveBeenCalledWith('report-1');
    expect(reportCount.refresh).toHaveBeenCalledOnce();
    expect(texts('.admin-list__text')).toEqual(['ui.chat.unsupported']);
  });

  it('keeps it and shows the error when resolving fails', async () => {
    const { texts, click, adminService } = await setup();
    adminService.resolveReport.mockReturnValue(
      throwError(() => new Error('boom')),
    );

    await click('ui.admin.resolve');

    expect(texts('[role=alert]')).toEqual([
      ExceptionStatusKeys.InternalServerError,
    ]);
    expect(texts('.admin-list__text')).toHaveLength(2);
  });
});
