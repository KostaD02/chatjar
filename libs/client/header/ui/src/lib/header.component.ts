import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';

import { catchError, EMPTY, finalize, tap } from 'rxjs';

import { LayoutService, ThemeService } from '@chatjar/client/infra/core';
import { ThemeEnum } from '@chatjar/client/infra/types';
import { DialogComponent, DrawerComponent } from '@chatjar/client/infra/ui';
import { extractErrorKey } from '@chatjar/client/infra/util';

import { ReportCountService } from '@chatjar/client/admin/data-access';
import {
  ACCOUNT_NAVIGATION,
  ADMIN_NAVIGATION,
  GUEST_NAVIGATION,
  USER_NAVIGATION,
} from '@chatjar/client/header/core';
import {
  LanguageSelectComponent,
  TranslatePipe,
} from '@chatjar/client/i18n/ui';
import { IdentityService } from '@chatjar/client/identity/data-access';

import { NavigationListComponent } from './navigation-list/navigation-list.component';

@Component({
  selector: 'cj-header',
  imports: [
    DialogComponent,
    DrawerComponent,
    LanguageSelectComponent,
    NavigationListComponent,
    RouterLink,
    RouterLinkActive,
    TranslatePipe,
  ],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeaderComponent {
  private readonly identityService = inject(IdentityService);
  private readonly router = inject(Router);
  private readonly themeService = inject(ThemeService);

  readonly accountNavigation = ACCOUNT_NAVIGATION;
  readonly adminNavigation = ADMIN_NAVIGATION;

  readonly actor = this.identityService.actor;
  readonly isAdmin = this.identityService.isAdmin;
  readonly isUser = computed(() => this.actor()?.kind === 'user');
  readonly mainNavigation = computed(() =>
    this.isUser() ? USER_NAVIGATION : GUEST_NAVIGATION,
  );
  readonly leaveKey = computed(() =>
    this.isUser() ? 'ui.chat.sign_out' : 'ui.chat.leave',
  );
  readonly isMobileView = inject(LayoutService).isMobileView;
  readonly reportCount = inject(ReportCountService).count;
  readonly isDark = computed(
    () => this.themeService.theme() === ThemeEnum.Dark,
  );
  readonly isMenuOpen = signal(false);
  readonly isConfirming = signal(false);
  readonly isPending = signal(false);
  readonly errorKey = signal<string | null>(null);

  toggleTheme(): void {
    this.themeService.toggle();
  }

  // * A guest can't come back to the same nickname, so ask first
  askToLeave(): void {
    this.isMenuOpen.set(false);
    this.errorKey.set(null);

    if (this.isUser()) {
      this.leave();
    } else {
      this.isConfirming.set(true);
    }
  }

  leave(): void {
    this.isPending.set(true);
    this.errorKey.set(null);

    this.identityService
      .leave()
      .pipe(
        tap(() => {
          this.isConfirming.set(false);
          this.router.navigateByUrl('/');
        }),
        catchError((error: unknown) => {
          this.errorKey.set(extractErrorKey(error));
          return EMPTY;
        }),
        finalize(() => this.isPending.set(false)),
      )
      .subscribe();
  }
}
