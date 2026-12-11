import { describe, it, expect } from 'vitest';
import { daysBetween, addDays, isValidDate, todayIST } from '../../lib/dates.js';
import { formatINR, formatWt } from '../../lib/format.js';

describe('dates', () => {
  it('days between and add', () => {
    expect(daysBetween('2026-03-31', '2026-04-01')).toBe(1);
    expect(daysBetween('2028-02-01', '2028-03-01')).toBe(29);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('validates dates', () => {
    expect(isValidDate('2026-02-29')).toBe(false);
    expect(isValidDate('2028-02-29')).toBe(true);
  });
  it('today in IST rolls over at IST midnight', () => {
    expect(todayIST(new Date('2026-03-31T18:31:00Z'))).toBe('2026-04-01');
    expect(todayIST(new Date('2026-03-31T18:29:00Z'))).toBe('2026-03-31');
  });
});

describe('format', () => {
  it('Indian number grouping', () => {
    expect(formatINR(123456)).toBe('₹1,23,456.00');
    expect(formatINR(12345678.5)).toBe('₹1,23,45,678.50');
    expect(formatWt(1.5)).toBe('1.500 g');
  });
});
