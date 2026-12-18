/**
 * India-specific date, time (IST), number (Indian grouping), and INR currency utilities.
 */

export const INDIA_TIMEZONE = 'Asia/Kolkata';

export function formatIstDate(isoOrDate: string | Date | undefined | null, includeTime = false): string {
  if (!isoOrDate) return '—';
  const date = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) return '—';

  const formattedDate = new Intl.DateTimeFormat('en-IN', {
    timeZone: INDIA_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);

  if (!includeTime) {
    return formattedDate;
  }

  const formattedTime = new Intl.DateTimeFormat('en-IN', {
    timeZone: INDIA_TIMEZONE,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
    .format(date)
    .toUpperCase();

  return `${formattedDate}, ${formattedTime} IST`;
}

export function formatIstTime(isoOrDate: string | Date | undefined | null): string {
  if (!isoOrDate) return '—';
  const date = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) return '—';

  const formattedTime = new Intl.DateTimeFormat('en-IN', {
    timeZone: INDIA_TIMEZONE,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
    .format(date)
    .toUpperCase();

  return `${formattedTime} IST`;
}

export function formatInrCurrency(amount: number, maximumFractionDigits = 0): string {
  if (!Number.isFinite(amount)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits,
  }).format(amount);
}

export function formatIndianNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return new Intl.NumberFormat('en-IN').format(value);
}
