// * Chrome has no Georgian date formats and would fall back to 12-hour time
export function formatDate(
  date: string,
  locale: string,
  options: Intl.DateTimeFormatOptions,
): string {
  return new Intl.DateTimeFormat([locale, 'en-GB'], options).format(
    new Date(date),
  );
}
