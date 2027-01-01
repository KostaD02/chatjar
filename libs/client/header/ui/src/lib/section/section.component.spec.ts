import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { ReportCountService } from '@chatjar/client/admin/data-access';
import { ADMIN_NAVIGATION } from '@chatjar/client/header/core';
import { I18nService } from '@chatjar/client/i18n/data-access';

import { SectionComponent } from './section.component';

@Component({
  imports: [SectionComponent],
  template: `<cj-section heading="Admin" [items]="items">content</cj-section>`,
})
class PageComponent {
  readonly items = ADMIN_NAVIGATION;
}

const setup = async (url: string, count = 0) => {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: 'admin', component: PageComponent },
        { path: 'admin/:page', component: PageComponent },
      ]),
      { provide: ReportCountService, useValue: { count: signal(count) } },
      { provide: I18nService, useValue: { translate: (key: string) => key } },
    ],
  });

  const harness = await RouterTestingHarness.create(url);
  await harness.fixture.whenStable();
  const element = harness.routeNativeElement;
  const text = (selector: string) =>
    element?.querySelector(selector)?.textContent?.trim();

  return { harness, element, text };
};

describe('SectionComponent', () => {
  it('is named after the open page', async () => {
    const { harness, text } = await setup('/admin?from=menu');

    expect(text('h1')).toBe('ui.admin.users');

    await harness.navigateByUrl('/admin/reports');
    await harness.fixture.whenStable();

    expect(
      harness.routeNativeElement?.querySelector('h1')?.textContent,
    ).toContain('ui.admin.reports');
  });

  it('shows the number of open reports next to their page', async () => {
    const { element, text } = await setup('/admin', 2);

    expect(element?.querySelectorAll('.kd-chip')).toHaveLength(1);
    expect(text('[href="/admin/reports"] .kd-chip')).toBe('2');
  });

  it('hides the number once nothing is left', async () => {
    const { element } = await setup('/admin');

    expect(element?.querySelector('.kd-chip')).toBeNull();
  });
});
