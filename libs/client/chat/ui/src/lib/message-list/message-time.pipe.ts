import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'messageTime' })
export class MessageTimePipe implements PipeTransform {
  transform(createdAt: string, locale: string): string {
    const date = new Date(createdAt);
    const isToday = date.toDateString() === new Date().toDateString();

    // * Chrome has no Georgian date formats and would fall back to 12-hour time
    return new Intl.DateTimeFormat([locale, 'en-GB'], {
      ...(!isToday && { dateStyle: 'short' }),
      timeStyle: 'short',
    }).format(date);
  }
}
