import { TestBed } from '@angular/core/testing';

import { I18nService } from '@chatjar/client/i18n/data-access';

import { PasswordToggleComponent } from './password-toggle.component';

describe('PasswordToggleComponent', () => {
  it('shows and hides the password', async () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: I18nService, useValue: { translate: (key: string) => key } },
      ],
    });
    const field = document.createElement('input');
    field.type = 'password';

    const fixture = TestBed.createComponent(PasswordToggleComponent);
    fixture.componentRef.setInput('field', field);
    await fixture.whenStable();

    const button = fixture.nativeElement.querySelector('button');
    const click = async () => {
      button.click();
      await fixture.whenStable();

      return [field.type, button.getAttribute('aria-pressed')];
    };

    expect(await click()).toEqual(['text', 'true']);
    expect(await click()).toEqual(['password', 'false']);
  });
});
