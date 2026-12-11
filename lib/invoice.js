/** Financial-year, invoice-number and amount-in-words helpers (pure). */

/** Indian financial year (1 April - 31 March) of a 'YYYY-MM-DD' date, e.g. '2026-27'. */
export function financialYear(dateStr) {
  const [y, m] = String(dateStr).split('-').map(Number);
  if (!y || !m) throw new Error(`Invalid date: ${dateStr}`);
  const start = m >= 4 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

export const MODE_CODES = Object.freeze({ cash: 'C', online: 'O' });

export function formatInvoiceNo(mode, seq, fy) {
  const code = MODE_CODES[mode];
  if (!code) throw new Error(`Unknown payment mode: ${mode}`);
  if (!Number.isInteger(seq) || seq < 1) throw new Error('Invoice sequence must be a positive integer');
  return `SJ/${code}/${seq}/${fy}`;
}

export function parseInvoiceNo(no) {
  const m = /^SJ\/([CO])\/(\d+)\/(\d{4}-\d{2})$/.exec(String(no));
  if (!m) return null;
  return { mode: m[1] === 'C' ? 'cash' : 'online', seq: Number(m[2]), fy: m[3] };
}

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven',
  'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigits(n) {
  if (n < 20) return ONES[n];
  return `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`;
}

function threeDigits(n) {
  const h = Math.floor(n / 100);
  const r = n % 100;
  return [h ? `${ONES[h]} Hundred` : '', r ? twoDigits(r) : ''].filter(Boolean).join(' ');
}

/** Integer to words in the Indian system (thousand, lakh, crore). */
export function numberToIndianWords(num) {
  let n = Math.floor(Math.abs(Number(num)));
  if (n === 0) return 'Zero';
  const parts = [];
  const crore = Math.floor(n / 10_000_000);
  n %= 10_000_000;
  const lakh = Math.floor(n / 100_000);
  n %= 100_000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  if (crore) parts.push(`${numberToIndianWords(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (n) parts.push(threeDigits(n));
  return parts.join(' ');
}

/** "Rupees One Lakh Twenty Three Thousand ... and Fifty Paise Only" */
export function amountInWords(amount) {
  const value = Math.round(Math.abs(Number(amount)) * 100);
  const rupees = Math.floor(value / 100);
  const paise = value % 100;
  let words = `Rupees ${numberToIndianWords(rupees)}`;
  if (paise) words += ` and ${twoDigits(paise)} Paise`;
  return `${Number(amount) < 0 ? 'Minus ' : ''}${words} Only`;
}
