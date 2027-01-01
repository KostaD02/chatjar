import { NavigationItem } from '@chatjar/client/header/types';

const CHAT: NavigationItem = {
  labelKey: 'ui.header.chat',
  path: '/chat',
  icon: 'chat',
};

export const USER_NAVIGATION: readonly NavigationItem[] = [CHAT];

export const GUEST_NAVIGATION: readonly NavigationItem[] = [
  CHAT,
  { labelKey: 'ui.account.sign_in.title', path: '/sign-in', icon: 'user' },
  { labelKey: 'ui.account.sign_up.title', path: '/sign-up', icon: 'plus' },
];

export const ACCOUNT_NAVIGATION: readonly NavigationItem[] = [
  {
    labelKey: 'ui.account.open',
    path: '/account',
    icon: 'user',
    isExact: true,
  },
  { labelKey: 'ui.bots.title', path: '/account/bots', icon: 'bot' },
  { labelKey: 'ui.webhooks.title', path: '/account/webhooks', icon: 'webhook' },
];

export const ADMIN_NAVIGATION: readonly NavigationItem[] = [
  { labelKey: 'ui.admin.users', path: '/admin', icon: 'users', isExact: true },
  {
    labelKey: 'ui.admin.channels.title',
    path: '/admin/channels',
    icon: 'hash',
  },
  {
    labelKey: 'ui.admin.reports',
    path: '/admin/reports',
    icon: 'flag',
    hasReportCount: true,
  },
  {
    labelKey: 'ui.admin.restrictions',
    path: '/admin/restrictions',
    icon: 'ban',
  },
];
