import { withTransaction } from '../db.js';
import { notFound, conflict, badRequest } from '../errors.js';
import { round2, round3 } from '../pricing.js';
import { financialYear } from '../invoice.js';
import { todayIST } from '../dates.js';
import { computeGirviPosition, maxPrincipal, allocatePayment, isInterestOverdue } from '../girvi.js';
import { nextSeq } from './counters.js';
import { ratesAsOf } from './rates.js';

function position(loan, payments, asOf) {
  return computeGirviPosition({
    principal: loan.principal,
    ratePm: loan.interest_rate_pm,
    startDate: loan.start_date,
    payments,
    asOf,
  });
}

/** Valuation of pledged items at the rate on or before `date`. */
export async function valueItems(conn, userId, items, date) {
  const rates = await ratesAsOf(conn, userId, date);
  return items.map((i) => {
    const rate = rates[i.purity];
    if (!rate) throw badRequest(`No ${i.purity} gold rate on or before ${date}`);
    return { ...i, gross_wt: round3(i.gross_wt), net_wt: round3(i.net_wt), rate, value: round2(round3(i.net_wt) * rate) };
  });
}

export async function createLoan(conn, userId, data, { maxLtv }) {
  return withTransaction(conn, async (trx) => {
    const customer = await trx('customers').where({ id: data.customer_id, user_id: userId }).first('id');
    if (!customer) throw notFound('Customer');
    const items = await valueItems(trx, userId, data.items, data.start_date);
    const valuation = round2(items.reduce((a, i) => a + i.value, 0));
    const limit = maxPrincipal(valuation, maxLtv);
    if (data.principal > limit) {
      throw badRequest(`Principal exceeds ${maxLtv}% of the valuation (maximum ₹${limit.toFixed(2)})`, { valuation, limit });
    }
    const fy = financialYear(data.start_date);
    const loan_no = `GL/${await nextSeq(trx, userId, 'girvi', fy)}/${fy}`;
    const [id] = await trx('girvi_loans').insert({
      user_id: userId,
      loan_no,
      customer_id: data.customer_id,
      start_date: data.start_date,
      principal: round2(data.principal),
      interest_rate_pm: data.interest_rate_pm,
      valuation,
      ltv_pct: round2((data.principal / valuation) * 100),
      notes: data.notes,
      status: 'active',
    });
    await trx('girvi_items').insert(items.map((i) => ({ ...i, loan_id: id, user_id: userId })));
    return { id, loan_no, valuation, limit };
  });
}

export async function listLoans(conn, userId, { status } = {}, asOf = todayIST()) {
  const q = conn('girvi_loans as g')
    .join('customers as c', 'c.id', 'g.customer_id')
    .where('g.user_id', userId)
    .orderBy('g.start_date', 'desc')
    .select('g.*', 'c.name as customer_name', 'c.phone as customer_phone');
  if (status) q.andWhere('g.status', status);
  const loans = await q;
  if (!loans.length) return [];
  const payments = await conn('girvi_payments').whereIn('loan_id', loans.map((l) => l.id)).andWhere('user_id', userId);
  const weights = await conn('girvi_items').whereIn('loan_id', loans.map((l) => l.id)).groupBy('loan_id').select('loan_id').sum({ net_wt: 'net_wt' });
  const wById = new Map(weights.map((w) => [w.loan_id, round3(w.net_wt)]));
  return loans.map((l) => {
    const pos = position(l, payments.filter((p) => p.loan_id === l.id), l.status === 'released' ? l.released_on : asOf);
    return {
      ...l,
      net_wt: wById.get(l.id) || 0,
      principal_outstanding: pos.principalOutstanding,
      interest_outstanding: pos.interestOutstanding,
      total_outstanding: pos.totalOutstanding,
      days_since_interest_paid: pos.daysSinceInterestPaid,
      interest_overdue: l.status === 'active' && isInterestOverdue(pos),
    };
  });
}

export async function getLoan(conn, userId, id, asOf = todayIST()) {
  const loan = await conn('girvi_loans as g')
    .join('customers as c', 'c.id', 'g.customer_id')
    .where({ 'g.id': id, 'g.user_id': userId })
    .first('g.*', 'c.name as customer_name', 'c.phone as customer_phone', 'c.address as customer_address');
  if (!loan) throw notFound('Girvi loan');
  const items = await conn('girvi_items').where({ loan_id: id, user_id: userId });
  const payments = await conn('girvi_payments').where({ loan_id: id, user_id: userId }).orderBy('paid_on').orderBy('id');
  const pos = position(loan, payments, loan.status === 'released' ? loan.released_on : asOf);
  return { ...loan, items, payments, position: { ...pos, interestOverdue: loan.status === 'active' && isInterestOverdue(pos) } };
}

async function lockLoanAndPosition(trx, userId, id, paidOn) {
  const loan = await trx('girvi_loans').where({ id, user_id: userId }).forUpdate().first();
  if (!loan) throw notFound('Girvi loan');
  if (loan.status !== 'active') throw conflict('This loan is already released');
  if (paidOn < loan.start_date) throw badRequest('Payment date cannot be before the loan start date');
  const payments = await trx('girvi_payments').where({ loan_id: id, user_id: userId }).orderBy('paid_on');
  const last = payments.at(-1);
  if (last && paidOn < last.paid_on) throw badRequest('Payments must be entered in date order');
  return { loan, pos: position(loan, payments, paidOn) };
}

async function writePayment(trx, userId, loan, pos, amount, paidOn, mode) {
  const alloc = allocatePayment(pos, amount);
  await trx('girvi_payments').insert({
    user_id: userId, loan_id: loan.id, paid_on: paidOn, amount: round2(amount), mode,
    interest_component: alloc.interest_component, principal_component: alloc.principal_component,
  });
  const remaining = round2(pos.totalOutstanding - amount);
  const released = remaining <= 0.004;
  if (released) {
    await trx('girvi_loans').where({ id: loan.id, user_id: userId }).update({ status: 'released', released_on: paidOn, updated_at: trx.fn.now() });
  }
  return { ...alloc, outstanding_after: Math.max(0, remaining), status: released ? 'released' : 'active' };
}

/** Payment goes to accrued interest first, then principal; full payment releases the loan. */
export async function payLoan(conn, userId, id, data) {
  return withTransaction(conn, async (trx) => {
    const { loan, pos } = await lockLoanAndPosition(trx, userId, id, data.paid_on);
    const amount = round2(data.amount);
    if (amount > pos.totalOutstanding + 0.001) {
      throw badRequest(`Payment exceeds the outstanding amount of ₹${pos.totalOutstanding.toFixed(2)}`);
    }
    return writePayment(trx, userId, loan, pos, amount, data.paid_on, data.mode);
  });
}

/** Settle the exact outstanding (interest + principal) and release the ornaments. */
export async function releaseLoan(conn, userId, id, data) {
  return withTransaction(conn, async (trx) => {
    const { loan, pos } = await lockLoanAndPosition(trx, userId, id, data.paid_on);
    if (pos.totalOutstanding <= 0) {
      await trx('girvi_loans').where({ id, user_id: userId }).update({ status: 'released', released_on: data.paid_on });
      return { status: 'released', amount: 0 };
    }
    const r = await writePayment(trx, userId, loan, pos, pos.totalOutstanding, data.paid_on, data.mode);
    return { ...r, amount: pos.totalOutstanding };
  });
}
