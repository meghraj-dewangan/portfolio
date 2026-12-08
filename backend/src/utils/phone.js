/**
 * Stores every number in one shape (+<country><number>) so that
 * "98765 43210", "09876543210" and "+91-9876543210" count as the same number.
 * Returns null when the input is not a plausible phone number.
 */
export function normalizePhone(input, countryCode = '91') {
  const raw = String(input ?? '').trim();
  if (!raw || !/^\+?[\d\s\-().]+$/.test(raw)) return null;

  let digits = raw.replace(/\D/g, '');
  if (!raw.startsWith('+')) {
    if (digits.startsWith('00')) {
      digits = digits.slice(2);
    } else {
      digits = digits.replace(/^0+/, '');
      if (digits.length === 10) digits = `${countryCode}${digits}`;
    }
  }
  return digits.length >= 10 && digits.length <= 15 ? `+${digits}` : null;
}
