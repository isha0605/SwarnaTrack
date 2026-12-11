import { describe, it, expect } from 'vitest';
import { computeGirviPosition, maxPrincipal, allocatePayment, isInterestOverdue, dailyInterest } from '../../lib/girvi.js';

const base = { principal: 100000, ratePm: 1.5, startDate: '2026-01-01' };

describe('girvi', () => {
  it('LTV limit', () => {
    expect(maxPrincipal(200000, 75)).toBe(150000);
  });
  it('accrues simple interest per day at rate/30', () => {
    expect(dailyInterest(100000, 1.5)).toBe(50);
    const p = computeGirviPosition({ ...base, asOf: '2026-01-31' });
    expect(p.daysElapsed).toBe(30);
    expect(p.interestOutstanding).toBe(1500);
    expect(p.principalOutstanding).toBe(100000);
    expect(p.totalOutstanding).toBe(101500);
  });
  it('payments clear interest first, then principal', () => {
    const p = computeGirviPosition({
      ...base,
      payments: [{ paid_on: '2026-01-31', amount: 11500 }],
      asOf: '2026-01-31',
    });
    expect(p.allocations[0]).toMatchObject({ interest_component: 1500, principal_component: 10000 });
    expect(p.principalOutstanding).toBe(90000);
    expect(p.interestOutstanding).toBe(0);
    expect(p.interestPaidUpto).toBe('2026-01-31');
  });
  it('does not compound unpaid interest; accrues on reduced principal', () => {
    const p = computeGirviPosition({
      ...base,
      payments: [
        { paid_on: '2026-01-31', amount: 1000 }, // partial interest only
        { paid_on: '2026-03-02', amount: 50000 },
      ],
      asOf: '2026-04-01',
    });
    // Jan: 1500 accrued, 1000 paid -> 500 carried. Feb 1-Mar 2 (30 days): +1500 = 2000.
    expect(p.allocations[1]).toMatchObject({ interest_component: 2000, principal_component: 48000 });
    // Mar 2 - Apr 1 = 30 days on 52000 @1.5% = 780
    expect(p.principalOutstanding).toBe(52000);
    expect(p.interestOutstanding).toBe(780);
  });
  it('allocates a new payment and flags excess', () => {
    const pos = computeGirviPosition({ ...base, asOf: '2026-01-31' });
    expect(allocatePayment(pos, 500)).toEqual({ interest_component: 500, principal_component: 0, excess: 0 });
    expect(allocatePayment(pos, 200000)).toEqual({ interest_component: 1500, principal_component: 100000, excess: 98500 });
  });
  it('flags interest overdue after 30 days', () => {
    expect(isInterestOverdue(computeGirviPosition({ ...base, asOf: '2026-01-31' }))).toBe(false);
    expect(isInterestOverdue(computeGirviPosition({ ...base, asOf: '2026-02-15' }))).toBe(true);
  });
  it('ignores payments after asOf', () => {
    const p = computeGirviPosition({ ...base, payments: [{ paid_on: '2026-06-01', amount: 5000 }], asOf: '2026-01-11' });
    expect(p.interestOutstanding).toBe(500);
    expect(p.allocations).toHaveLength(0);
  });
});
