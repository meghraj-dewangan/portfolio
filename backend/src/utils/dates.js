import { config } from '../config/runtime.js';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/** Calendar parts of a moment in the configured timezone. */
export function zonedDate(date = new Date(), timeZone = config('APP_TIMEZONE')) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const get = (type) => parts.find((part) => part.type === type).value;
  const year = get('year');
  const month = get('month');
  const day = get('day');

  return {
    year,
    month,
    day,
    monthFolder: `${month}-${MONTHS[Number(month) - 1]}`,
    iso: `${year}-${month}-${day}`,
  };
}

/** Formatted clock time (e.g. "11:05 PM") in the configured timezone. */
export function zonedTime(date = new Date(), timeZone = config('APP_TIMEZONE')) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}
