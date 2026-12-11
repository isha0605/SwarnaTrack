import { round2, round3, paymentStatus } from '../pricing.js';
import { withTransaction } from '../db.js';
import { notFound, conflict, badRequest } from '../errors.js';

export async function listLots(conn, userId, { status } = {}) {
  const q = conn('bullion_lots').where({ user_id: userId }).orderBy('purchase_date', 'desc').orderBy('id', 'desc');
  if (status === 'available') q.andWhere('remaining_wt', '>', 0);
  if (status === 'unpaid') q.whereIn('payment_status', ['unpaid', 'partial']);
  return (await q).map((l) => ({ ...l, balance_due: round2(l.total_cost - l.paid_amount) }));
}

export async function getLot(conn, userId, id) {
  const lot = await conn('bullion_lots').where({ id, user_id: userId }).first();
  if (!lot) throw notFound('Bullion lot');
  const payments = await conn('supplier_payments').where({ lot_id: id, user_id: userId }).orderBy('paid_on');
  const sales = await conn('sale_items as si')
    .join('sales as s', 's.id', 'si.sale_id')
    .where({ 'si.lot_id': id, 'si.user_id': userId })
    .select('s.id as sale_id', 's.invoice_no', 's.sale_date', 'si.net_wt', 'si.rate', 'si.line_total');
  const issues = await conn('karigar_jobs as j')
    .join('karigars as k', 'k.id', 'j.karigar_id')
    .where({ 'j.lot_id': id, 'j.user_id': userId })
    .select('j.id', 'j.job_no', 'j.issue_date', 'j.issued_wt', 'k.name as karigar_name');
  return { ...lot, balance_due: round2(lot.total_cost - lot.paid_amount), payments, sales, issues };
}

export async function createLot(conn, userId, data) {
  const total_cost = round2(data.total_wt * data.cost_per_gram);
  const [id] = await conn('bullion_lots').insert({
    ...data,
    total_wt: round3(data.total_wt),
    remaining_wt: round3(data.total_wt),
    total_cost,
    user_id: userId,
  });
  return getLot(conn, userId, id);
}

export async function updateLot(conn, userId, id, data) {
  await getLot(conn, userId, id);
  await conn('bullion_lots').where({ id, user_id: userId }).update({ ...data, updated_at: conn.fn.now() });
  return getLot(conn, userId, id);
}

export async function deleteLot(conn, userId, id) {
  const lot = await getLot(conn, userId, id);
  if (lot.remaining_wt !== lot.total_wt || lot.payments.length) {
    throw conflict('Lot has been used or paid against and cannot be deleted');
  }
  await conn('bullion_lots').where({ id, user_id: userId }).del();
  return { deleted: true };
}

/** Pay the supplier an instalment against a lot. Overpayment is refused. */
export async function addSupplierPayment(conn, userId, lotId, data) {
  return withTransaction(conn, async (trx) => {
    const lot = await trx('bullion_lots').where({ id: lotId, user_id: userId }).forUpdate().first();
    if (!lot) throw notFound('Bullion lot');
    const due = round2(lot.total_cost - lot.paid_amount);
    const amount = round2(data.amount);
    if (due <= 0) throw conflict('This lot is already fully paid');
    if (amount > due + 0.001) {
      throw badRequest(`Payment of ${amount.toFixed(2)} exceeds the balance due of ${due.toFixed(2)}`);
    }
    if (data.paid_on < lot.purchase_date) throw badRequest('Payment date cannot be before the purchase date');
    await trx('supplier_payments').insert({ ...data, amount, lot_id: lotId, user_id: userId });
    const paid = round2(lot.paid_amount + amount);
    await trx('bullion_lots')
      .where({ id: lotId, user_id: userId })
      .update({ paid_amount: paid, payment_status: paymentStatus(lot.total_cost, paid), updated_at: trx.fn.now() });
    return { lot_id: lotId, paid_amount: paid, balance_due: round2(lot.total_cost - paid), payment_status: paymentStatus(lot.total_cost, paid) };
  });
}

/**
 * Take `weight` grams out of a locked lot. Caller must hold the row lock.
 * The UPDATE is also guarded in SQL so remaining_wt can never go negative.
 */
export async function deductFromLot(trx, userId, lot, weight) {
  const w = round3(weight);
  const n = await trx('bullion_lots')
    .where({ id: lot.id, user_id: userId })
    .andWhere('remaining_wt', '>=', w)
    .update({ remaining_wt: trx.raw('remaining_wt - ?', [w]), updated_at: trx.fn.now() });
  if (n !== 1) throw conflict(`Insufficient stock in lot ${lot.lot_no}`);
}
