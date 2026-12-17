import { Pipe, PipeTransform } from '@angular/core';

import { formatDate } from '@chatjar/client/i18n/core';

@Pipe({ name: 'messageTime' })
export class MessageTimePipe implements PipeTransform {
  transform(createdAt: string, locale: string, today: string): string {
    const isToday = new Date(createdAt).toDateString() === today;

    return formatDate(createdAt, locale, {
      ...(!isToday && { dateStyle: 'short' }),
      timeStyle: 'short',
    });
  }
}
