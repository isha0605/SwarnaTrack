/**
 * Girvi (gold pledge loan) math - pure and unit tested.
 *
 * Simple interest at `ratePm` % per month, accrued per day at ratePm/30 % on
 * the outstanding PRINCIPAL only (unpaid interest never compounds).
 * Each payment settles accrued interest first, then principal.
 */
import { round2 } from './pricing.js';
import { daysBetween } from './dates.js';

export function maxPrincipal(valuation, maxLtvPercent) {
  return round2((Number(valuation) * Number(maxLtvPercent)) / 100);
}

export function dailyInterest(principal, ratePm) {
  return (Number(principal) * Number(ratePm)) / 100 / 30;
}

/**
 * @param {{principal:number, ratePm:number, startDate:string,
 *          payments?:Array<{paid_on:string, amount:number}>, asOf:string}} p
 */
export function computeGirviPosition({ principal, ratePm, startDate, payments = [], asOf }) {
  let outstandingPrincipal = round2(principal);
  let accrued = 0; // unpaid interest carried forward
  let lastDate = startDate;
  let interestPaidUpto = startDate; // last date on which interest was fully settled
  let totalInterestPaid = 0;
  let totalPrincipalPaid = 0;
  const allocations = [];

  const sorted = [...payments].sort((a, b) => String(a.paid_on).localeCompare(String(b.paid_on)));
  for (const p of sorted) {
    if (p.paid_on < startDate) throw new Error('Payment dated before loan start');
    if (p.paid_on > asOf) break;
    const days = Math.max(0, daysBetween(lastDate, p.paid_on));
    accrued = round2(accrued + dailyInterest(outstandingPrincipal, ratePm) * days);
    lastDate = p.paid_on;

    const amount = round2(p.amount);
    const toInterest = Math.min(amount, accrued);
    const toPrincipal = Math.min(round2(amount - toInterest), outstandingPrincipal);
    accrued = round2(accrued - toInterest);
    outstandingPrincipal = round2(outstandingPrincipal - toPrincipal);
    totalInterestPaid = round2(totalInterestPaid + toInterest);
    totalPrincipalPaid = round2(totalPrincipalPaid + toPrincipal);
    if (accrued <= 0.004) interestPaidUpto = p.paid_on;
    allocations.push({
      paid_on: p.paid_on,
      amount,
      interest_component: round2(toInterest),
      principal_component: round2(toPrincipal),
      excess: round2(amount - toInterest - toPrincipal),
    });
  }

  const tailDays = Math.max(0, daysBetween(lastDate, asOf));
  const interestOutstanding = round2(accrued + dailyInterest(outstandingPrincipal, ratePm) * tailDays);
  const daysSinceInterestPaid = Math.max(0, daysBetween(interestPaidUpto, asOf));

  return {
    asOf,
    principalOutstanding: outstandingPrincipal,
    interestOutstanding,
    totalOutstanding: round2(outstandingPrincipal + interestOutstanding),
    totalInterestPaid,
    totalPrincipalPaid,
    interestPaidUpto,
    daysSinceInterestPaid,
    daysElapsed: Math.max(0, daysBetween(startDate, asOf)),
    allocations,
  };
}

/** Split a new payment made on `paidOn` against the current position. */
export function allocatePayment(position, amount) {
  const a = round2(amount);
  const toInterest = Math.min(a, position.interestOutstanding);
  const toPrincipal = Math.min(round2(a - toInterest), position.principalOutstanding);
  return {
    interest_component: round2(toInterest),
    principal_component: round2(toPrincipal),
    excess: round2(a - toInterest - toPrincipal),
  };
}

/** Interest overdue when unpaid for more than `graceDays` (default one month). */
export function isInterestOverdue(position, graceDays = 30) {
  return position.interestOutstanding > 0 && position.daysSinceInterestPaid > graceDays;
}
