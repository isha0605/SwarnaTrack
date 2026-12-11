/** Display formatting (safe in browser and server). */
const inr = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const inr0 = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

/** ₹1,23,456.00 */
export function formatINR(v, { symbol = true } = {}) {
  const n = Number(v || 0);
  return `${n < 0 ? '-' : ''}${symbol ? '₹' : ''}${inr.format(Math.abs(n))}`;
}

export function formatINRShort(v) {
  const n = Number(v || 0);
  if (Math.abs(n) >= 1e7) return `₹${(n / 1e7).toFixed(2)} Cr`;
  if (Math.abs(n) >= 1e5) return `₹${(n / 1e5).toFixed(2)} L`;
  return `₹${inr0.format(n)}`;
}

/** Weights always to 3 decimals: 12.345 g */
export function formatWt(v, unit = true) {
  return `${Number(v || 0).toFixed(3)}${unit ? ' g' : ''}`;
}

export function formatDate(d) {
  if (!d) return '';
  const [y, m, day] = String(d).slice(0, 10).split('-');
  return `${day}-${m}-${y}`;
}

export function titleCase(s) {
  return String(s || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}
