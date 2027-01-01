import { TestBed } from '@angular/core/testing';

import { ActorKind } from '@chatjar/infra';

import { I18nService } from '@chatjar/client/i18n/data-access';

import { ActorChipComponent } from './actor-chip.component';

const setup = async (kind: ActorKind) => {
  TestBed.configureTestingModule({
    providers: [
      { provide: I18nService, useValue: { translate: (key: string) => key } },
    ],
  });

  const fixture = TestBed.createComponent(ActorChipComponent);
  fixture.componentRef.setInput('kind', kind);
  await fixture.whenStable();

  return fixture.nativeElement.textContent.trim();
};

describe('ActorChipComponent', () => {
  it('marks bots and anonymous people', async () => {
    expect(await setup('bot')).toBe('ui.bots.bot');

    TestBed.resetTestingModule();

    expect(await setup('guest')).toBe('ui.chat.anonymous');
  });

  it('leaves people with an account as they are', async () => {
    expect(await setup('user')).toBe('');
  });
});
