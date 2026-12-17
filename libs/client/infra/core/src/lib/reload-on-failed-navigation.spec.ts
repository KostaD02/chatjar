import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NavigationError, Router } from '@angular/router';

import { reloadOnFailedNavigation } from './reload-on-failed-navigation';

const setup = (navigated = true) => {
  const assign = vi.fn();

  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: Router, useValue: { navigated } },
    ],
  });
  TestBed.overrideProvider(DOCUMENT, { useValue: { location: { assign } } });

  return { assign, http: TestBed.inject(HttpTestingController) };
};

const fail = () =>
  TestBed.runInInjectionContext(() =>
    reloadOnFailedNavigation({ url: '/admin' } as NavigationError),
  );

describe('reloadOnFailedNavigation', () => {
  it('loads the page from the server', () => {
    const { assign, http } = setup();

    fail();
    http.expectOne({ method: 'HEAD', url: '/admin' }).flush('');

    expect(assign).toHaveBeenCalledWith('/admin');
  });

  it('keeps the current page without a connection', () => {
    const { assign, http } = setup();

    fail();
    http.expectOne('/admin').error(new ProgressEvent('error'));

    expect(assign).not.toHaveBeenCalled();
  });

  it('never reloads the first page', () => {
    const { assign, http } = setup(false);

    fail();

    http.expectNone('/admin');
    expect(assign).not.toHaveBeenCalled();
  });
});
