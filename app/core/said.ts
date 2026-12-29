// Dates in words. Building a formatter takes about as long as a hundred uses of it, and the pages say hundreds of dates, so each one is built once.

const built = new Map<string, Intl.DateTimeFormat>();

/** The same as `toLocaleDateString("en-GB", how)`, without building the formatter again. */
export function said(t: number | string | Date, how: Intl.DateTimeFormatOptions): string {
  const at = t instanceof Date ? t : new Date(t);
  if (Number.isNaN(at.getTime())) return "";
  // Somebody travelling with their computer changes the time zone while the program runs.
  const key = `${at.getTimezoneOffset()} ${JSON.stringify(how)}`;
  let f = built.get(key);
  if (!f) built.set(key, f = new Intl.DateTimeFormat("en-GB", how));
  return f.format(at);
}
