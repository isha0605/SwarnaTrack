import { describe, it, expect } from 'vitest';
import { financialYear, formatInvoiceNo, parseInvoiceNo, numberToIndianWords, amountInWords } from '../../lib/invoice.js';

describe('financial year', () => {
  it('starts on 1 April', () => {
    expect(financialYear('2027-03-31')).toBe('2026-27');
    expect(financialYear('2027-04-01')).toBe('2027-28');
    expect(financialYear('2026-12-11')).toBe('2026-27');
    expect(financialYear('2099-04-01')).toBe('2099-00');
  });
});

describe('invoice numbers', () => {
  it('formats SJ/<mode>/<seq>/<fy>', () => {
    expect(formatInvoiceNo('cash', 1, '2026-27')).toBe('SJ/C/1/2026-27');
    expect(formatInvoiceNo('online', 42, '2027-28')).toBe('SJ/O/42/2027-28');
  });
  it('rejects bad input', () => {
    expect(() => formatInvoiceNo('card', 1, '2026-27')).toThrow();
    expect(() => formatInvoiceNo('cash', 0, '2026-27')).toThrow();
  });
  it('parses back', () => {
    expect(parseInvoiceNo('SJ/O/42/2027-28')).toEqual({ mode: 'online', seq: 42, fy: '2027-28' });
    expect(parseInvoiceNo('XX/1')).toBeNull();
  });
});

describe('amount in words (Indian numbering)', () => {
  it('handles lakh and crore', () => {
    expect(numberToIndianWords(0)).toBe('Zero');
    expect(numberToIndianWords(105)).toBe('One Hundred Five');
    expect(numberToIndianWords(123456)).toBe('One Lakh Twenty Three Thousand Four Hundred Fifty Six');
    expect(numberToIndianWords(12345678)).toBe('One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight');
    expect(numberToIndianWords(1000000000)).toBe('One Hundred Crore');
  });
  it('adds paise', () => {
    expect(amountInWords(110281)).toBe('Rupees One Lakh Ten Thousand Two Hundred Eighty One Only');
    expect(amountInWords(1.5)).toBe('Rupees One and Fifty Paise Only');
  });
});
