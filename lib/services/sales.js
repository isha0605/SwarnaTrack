import { withTransaction } from '../db.js';
import { notFound, conflict, badRequest } from '../errors.js';
import {
  round2, round3, ornamentPrice, bullionPrice, oldGoldLine, computeSaleTotals, paymentStatus,
  isInterstate, hsnFor,
} from '../pricing.js';
import { financialYear, formatInvoiceNo } from '../invoice.js';
import { nextSeq } from './counters.js';
import { ratesAsOf } from './rates.js';
import { deductFromLot } from './bullion.js';
import { refreshMemoStatus } from './memos.js';

/**
 * Create a sale. Everything runs in ONE transaction:
 *   1. lock & validate customer / memo / ornaments / lots (SELECT ... FOR UPDATE)
 *   2. price every line at the latest rate on or before the sale date
 *   3. only then take the next gap-free invoice number and write rows
 * Any refusal throws before step 3, and the rollback guarantees zero rows remain.
 *
 * @param {{gstRate:number, shopState:string}} settings
 */
export async function createSale(conn, userId, input, settings) {
  return withTransaction(conn, async (trx) => {
    const customer = await trx('customers').where({ id: input.customer_id, user_id: userId }).first();
    if (!customer) throw notFound('Customer');

    let memo = null;
    let memoLines = [];
    if (input.memo_id) {
      memo = await trx('memos').where({ id: input.memo_id, user_id: userId }).forUpdate().first();
      if (!memo) throw notFound('Memo');
      if (memo.customer_id !== customer.id) throw badRequest('This memo belongs to a different customer');
      memoLines = await trx('memo_items').where({ memo_id: memo.id, user_id: userId, status: 'on_memo' }).forUpdate();
    }

    // ---- ornaments: whole pieces ----
    const ornIds = input.items.filter((i) => i.type === 'ornament').map((i) => i.ornament_id);
    if (new Set(ornIds).size !== ornIds.length) throw badRequest('The same piece is listed twice');
    const orns = ornIds.length
      ? await trx('ornaments').whereIn('id', ornIds).andWhere('user_id', userId).orderBy('id').forUpdate()
      : [];
    if (orns.length !== ornIds.length) throw notFound('Ornament');
    const ornById = new Map(orns.map((o) => [o.id, o]));
    const memoLineByOrn = new Map(memoLines.map((m) => [m.ornament_id, m]));
    for (const o of orns) {
      if (o.status === 'sold') throw conflict(`${o.tag_no} is already sold`);
      if (o.status === 'on_memo' && !memoLineByOrn.has(o.id)) {
        throw conflict(`${o.tag_no} is out on an approval memo and cannot be sold to anyone else`);
      }
      if (o.status === 'in_stock' && memo) {
        // fine: memo conversions may also add fresh pieces from stock
      }
    }

    // ---- bullion: partial grams, aggregated per lot ----
    const wantByLot = new Map();
    for (const i of input.items.filter((x) => x.type === 'bullion')) {
      wantByLot.set(i.lot_id, round3((wantByLot.get(i.lot_id) || 0) + i.weight));
    }
    const lotIds = [...wantByLot.keys()];
    const lots = lotIds.length
      ? await trx('bullion_lots').whereIn('id', lotIds).andWhere('user_id', userId).orderBy('id').forUpdate()
      : [];
    if (lots.length !== lotIds.length) throw notFound('Bullion lot');
    const lotById = new Map(lots.map((l) => [l.id, l]));
    for (const l of lots) {
      const want = wantByLot.get(l.id);
      if (want > round3(l.remaining_wt)) {
        throw conflict(`Insufficient stock in lot ${l.lot_no}: requested ${want.toFixed(3)} g, available ${Number(l.remaining_wt).toFixed(3)} g`);
      }
    }

    // ---- pricing ----
    const rates = await ratesAsOf(trx, userId, input.sale_date);
    const needRate = (purity) => {
      if (!rates[purity]) throw badRequest(`No ${purity} gold rate on or before ${input.sale_date}. Enter today's rates first.`);
      return rates[purity];
    };
    const lines = input.items.map((i) => {
      if (i.type === 'ornament') {
        const o = ornById.get(i.ornament_id);
        const p = ornamentPrice(o, needRate(o.purity));
        return {
          item_type: 'ornament', ornament_id: o.id, lot_id: null,
          description: `${o.name || o.category} (${o.tag_no})`, hsn: hsnFor('ornament'), huid: o.huid,
          purity: o.purity, gross_wt: o.gross_wt, net_wt: o.net_wt, rate: p.rate, gold_value: p.gold_value,
          making_type: o.making_type, making_value: o.making_value, making_charge: p.making_charge,
          stone_value: p.stone_value, line_total: p.total,
        };
      }
      const l = lotById.get(i.lot_id);
      const p = bullionPrice(i.weight, needRate(l.purity));
      return {
        item_type: 'bullion', ornament_id: null, lot_id: l.id,
        description: `Gold bullion ${l.purity} (Lot ${l.lot_no})`, hsn: hsnFor('bullion'), huid: null,
        purity: l.purity, gross_wt: p.net_wt, net_wt: p.net_wt, rate: p.rate, gold_value: p.gold_value,
        making_type: null, making_value: 0, making_charge: 0, stone_value: 0, line_total: p.total,
      };
    });

    const oldGold = input.old_gold.map((g) => {
      const rate = g.rate ?? needRate('24K');
      return { description: g.description, gross_wt: round3(g.gross_wt), touch_pct: g.touch_pct, rate, ...oldGoldLine({ ...g, rate }) };
    });

    const interstate = isInterstate(customer.state, settings.shopState);
    const totals = computeSaleTotals({ lines, oldGold, gstRate: settings.gstRate, interstate });
    if (totals.net_payable < 0) throw badRequest('Old gold value is more than the invoice total');
    const firstPayment = round2(input.payment?.amount || 0);
    if (firstPayment > totals.net_payable) throw badRequest('Payment received is more than the amount payable');

    // ---- everything validated: number the invoice and write ----
    const fy = financialYear(input.sale_date);
    const seq = await nextSeq(trx, userId, `sale_${input.payment_mode}`, fy);
    const invoice_no = formatInvoiceNo(input.payment_mode, seq, fy);

    const { gst_total, ...saleTotals } = totals;
    const [saleId] = await trx('sales').insert({
      user_id: userId,
      customer_id: customer.id,
      memo_id: memo?.id ?? null,
      sale_date: input.sale_date,
      payment_mode: input.payment_mode,
      fy,
      invoice_seq: seq,
      invoice_no,
      is_interstate: interstate,
      place_of_supply: customer.state,
      ...saleTotals,
      paid_amount: firstPayment,
      payment_status: paymentStatus(totals.net_payable, firstPayment),
      notes: input.notes ?? null,
    });

    await trx('sale_items').insert(lines.map((l) => ({ ...l, sale_id: saleId, user_id: userId })));
    if (oldGold.length) {
      await trx('sale_old_gold').insert(oldGold.map((g) => ({ ...g, sale_id: saleId, user_id: userId })));
    }
    if (firstPayment > 0) {
      await trx('sale_payments').insert({
        user_id: userId, sale_id: saleId, amount: firstPayment, paid_on: input.sale_date,
        mode: input.payment.mode, reference: input.payment.reference ?? null,
      });
    }
    if (ornIds.length) {
      const n = await trx('ornaments')
        .whereIn('id', ornIds)
        .andWhere('user_id', userId)
        .whereIn('status', ['in_stock', 'on_memo'])
        .update({ status: 'sold', updated_at: trx.fn.now() });
      if (n !== ornIds.length) throw conflict('Stock changed during the sale, please retry');
    }
    for (const l of lots) await deductFromLot(trx, userId, l, wantByLot.get(l.id));

    if (memo) {
      const converted = memoLines.filter((m) => ornById.has(m.ornament_id));
      if (converted.length) {
        await trx('memo_items')
          .whereIn('id', converted.map((m) => m.id))
          .update({ status: 'converted', sale_id: saleId, closed_on: input.sale_date, updated_at: trx.fn.now() });
      }
      await refreshMemoStatus(trx, userId, memo.id);
    }
    return { id: saleId, invoice_no, ...totals };
  });
}

export async function listSales(conn, userId, { from, to, status, q } = {}) {
  const query = conn('sales as s')
    .join('customers as c', 'c.id', 's.customer_id')
    .where('s.user_id', userId)
    .orderBy('s.sale_date', 'desc')
    .orderBy('s.id', 'desc')
    .select('s.*', 'c.name as customer_name', 'c.phone as customer_phone');
  if (from) query.andWhere('s.sale_date', '>=', from);
  if (to) query.andWhere('s.sale_date', '<=', to);
  if (status) query.andWhere('s.payment_status', status);
  if (q) query.andWhere((w) => w.where('s.invoice_no', 'like', `%${q}%`).orWhere('c.name', 'like', `%${q}%`));
  return (await query.limit(1000)).map((s) => ({ ...s, balance: round2(s.net_payable - s.paid_amount) }));
}

export async function getSale(conn, userId, id) {
  const sale = await conn('sales').where({ id, user_id: userId }).first();
  if (!sale) throw notFound('Sale');
  const [customer, items, old_gold, payments] = await Promise.all([
    conn('customers').where({ id: sale.customer_id, user_id: userId }).first(),
    conn('sale_items').where({ sale_id: id, user_id: userId }).orderBy('id'),
    conn('sale_old_gold').where({ sale_id: id, user_id: userId }).orderBy('id'),
    conn('sale_payments').where({ sale_id: id, user_id: userId }).orderBy('paid_on').orderBy('id'),
  ]);
  return { ...sale, balance: round2(sale.net_payable - sale.paid_amount), customer, items, old_gold, payments };
}

/** Record an instalment against a sale. Overpayment is refused. */
export async function addSalePayment(conn, userId, saleId, data) {
  return withTransaction(conn, async (trx) => {
    const sale = await trx('sales').where({ id: saleId, user_id: userId }).forUpdate().first();
    if (!sale) throw notFound('Sale');
    const due = round2(sale.net_payable - sale.paid_amount);
    const amount = round2(data.amount);
    if (due <= 0) throw conflict('This invoice is already fully paid');
    if (amount > due + 0.001) throw badRequest(`Payment of ${amount.toFixed(2)} exceeds the balance of ${due.toFixed(2)}`);
    if (data.paid_on < sale.sale_date) throw badRequest('Payment date cannot be before the sale date');
    await trx('sale_payments').insert({ ...data, amount, sale_id: saleId, user_id: userId });
    const paid = round2(sale.paid_amount + amount);
    const status = paymentStatus(sale.net_payable, paid);
    await trx('sales').where({ id: saleId, user_id: userId }).update({ paid_amount: paid, payment_status: status, updated_at: trx.fn.now() });
    return { sale_id: saleId, paid_amount: paid, balance: round2(sale.net_payable - paid), payment_status: status };
  });
}
