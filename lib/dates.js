/** Date helpers. All business dates are 'YYYY-MM-DD' strings in India time. */
const DAY_MS = 86_400_000;

export function todayIST(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

function toUTC(dateStr) {
  const [y, m, d] = String(dateStr).slice(0, 10).split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function isValidDate(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr))) return false;
  const t = toUTC(dateStr);
  return new Date(t).toISOString().slice(0, 10) === dateStr;
}

/** Whole days from a to b (b - a). */
export function daysBetween(a, b) {
  return Math.round((toUTC(b) - toUTC(a)) / DAY_MS);
}

export function addDays(dateStr, n) {
  return new Date(toUTC(dateStr) + n * DAY_MS).toISOString().slice(0, 10);
}

export function addMonths(dateStr, n) {
  const [y, m] = String(dateStr).split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}
