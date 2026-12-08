import { describe, expect, it } from 'vitest';
import { folderFor } from '../src/storage/paths.js';
import { zonedDate } from '../src/utils/dates.js';
import { normalizePhone } from '../src/utils/phone.js';
import { slugify } from '../src/utils/text.js';

describe('utilities', () => {
  it('uses the India calendar date for folders', () => {
    const lateEveningUtc = new Date('2026-12-06T20:00:00Z');
    expect(zonedDate(lateEveningUtc, 'Asia/Kolkata')).toMatchObject({
      year: '2026',
      monthFolder: '12-December',
      day: '07',
      iso: '2026-12-07',
    });
  });

  it('normalises phone numbers', () => {
    for (const input of ['9876543210', '098765-43210', '+91 98765 43210', '919876543210', '0091 9876543210']) {
      expect(normalizePhone(input)).toBe('+919876543210');
    }
    expect(normalizePhone('12345')).toBeNull();
    expect(normalizePhone('abc9876543210')).toBeNull();
  });

  it('builds safe names, including non-English ones', () => {
    expect(slugify('My Shop: v2.0!')).toBe('my-shop-v2-0');
    expect(slugify('Café Menu')).toBe('cafe-menu');
    expect(slugify('मेरा प्रोजेक्ट')).not.toBe('item');
    expect(slugify('///', 'x')).toBe('x');
  });

  it('adds a name folder only for per-item types', () => {
    const date = ['2026', '12-December', '07'];
    expect(folderFor(date, 'projects', 'My App')).toEqual([...date, 'projects', 'my-app']);
    expect(folderFor(date, 'profile', 'ignored')).toEqual([...date, 'profile']);
  });
});
