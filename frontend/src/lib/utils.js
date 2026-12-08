export const cn = (...parts) => parts.filter(Boolean).join(' ');

export const formatMonth = (value) =>
  value ? new Date(value).toLocaleDateString('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' }) : '';

export const formatPeriod = ({ startDate, endDate, current }) =>
  [formatMonth(startDate), current ? 'Present' : formatMonth(endDate)].filter(Boolean).join(' – ');

export const initials = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase() || 'P';

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
