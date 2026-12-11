/**
 * Pure pricing / GST math. No database or framework imports, so these
 * functions are shared by the API, the POS screen and the unit tests.
 */
import { PURITY_FACTORS, HSN } from './constants.js';

/** Round half away from zero to `dp` places, avoiding binary float drift. */
export function roundTo(value, dp) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  const f = 10 ** dp;
  return (Math.sign(n) * Math.round(Math.abs(n) * f + Number.EPSILON * f)) / f;
}
export const round2 = (v) => roundTo(v, 2);
export const round3 = (v) => roundTo(v, 3);

export function purityFactor(purity) {
  const f = PURITY_FACTORS[purity];
  if (f === undefined) throw new Error(`Unknown purity: ${purity}`);
  return f;
}

/** Fine (pure) gold content of a weight at a purity. */
export function fineWeight(weight, purity) {
  return round3(Number(weight) * purityFactor(purity));
}

/** net = gross - stone; null if the numbers are inconsistent. */
export function netWeight(gross, stone = 0) {
  const g = Number(gross);
  const s = Number(stone || 0);
  if (!(g > 0) || s < 0 || s >= g) return null;
  return round3(g - s);
}

/**
 * Latest rate on or before `date` for `purity`.
 * @param {Array<{rate_date:string,purity:string,rate_per_gram:number}>} rates
 */
export function pickRate(rates, purity, date) {
  let best = null;
  for (const r of rates) {
    if (r.purity !== purity) continue;
    const d = String(r.rate_date).slice(0, 10);
    if (d > date) continue;
    if (!best || d > String(best.rate_date).slice(0, 10)) best = r;
  }
  return best ? Number(best.rate_per_gram) : null;
}

export function makingCharge({ making_type, making_value, net_wt, gold_value }) {
  const v = Number(making_value || 0);
  switch (making_type) {
    case 'per_gram':
      return round2(Number(net_wt) * v);
    case 'percent':
      return round2((Number(gold_value) * v) / 100);
    case 'fixed':
      return round2(v);
    default:
      throw new Error(`Unknown making type: ${making_type}`);
  }
}

/** Live price of one ornament = net_wt x rate + making + stone_value. */
export function ornamentPrice(orn, rate) {
  const net_wt = round3(orn.net_wt);
  const gold_value = round2(net_wt * Number(rate));
  const making = makingCharge({ ...orn, net_wt, gold_value });
  const stone_value = round2(orn.stone_value || 0);
  return {
    net_wt,
    rate: round2(rate),
    gold_value,
    making_charge: making,
    stone_value,
    total: round2(gold_value + making + stone_value),
  };
}

/** Bullion sold by weight: no making, no stones. */
export function bullionPrice(weight, rate) {
  const w = round3(weight);
  const gold_value = round2(w * Number(rate));
  return { net_wt: w, rate: round2(rate), gold_value, making_charge: 0, stone_value: 0, total: gold_value };
}

/** Old gold taken in exchange: fine = gross x touch%, value = fine x rate. */
export function oldGoldLine({ gross_wt, touch_pct, rate }) {
  const fine_wt = round3((Number(gross_wt) * Number(touch_pct)) / 100);
  return { fine_wt, value: round2(fine_wt * Number(rate)) };
}

/** GST split: CGST+SGST within the shop's state, otherwise IGST. */
export function computeGst(taxable, gstRate, interstate) {
  const total = round2((Number(taxable) * Number(gstRate)) / 100);
  if (interstate) return { cgst: 0, sgst: 0, igst: total, total };
  const cgst = round2(total / 2);
  return { cgst, sgst: round2(total - cgst), igst: 0, total };
}

export function isInterstate(customerState, shopState) {
  const norm = (s) => String(s || '').trim().toLowerCase();
  return norm(customerState) !== '' && norm(customerState) !== norm(shopState);
}

/**
 * Full sale computation.
 * lines: priced lines ({gold_value, making_charge, stone_value, total})
 * oldGold: [{value}] - deducted AFTER GST.
 */
export function computeSaleTotals({ lines, oldGold = [], gstRate, interstate }) {
  const sum = (arr, k) => round2(arr.reduce((a, x) => a + Number(x[k] || 0), 0));
  const gold_value = sum(lines, 'gold_value');
  const making_total = sum(lines, 'making_charge');
  const stone_total = sum(lines, 'stone_value');
  const taxable_value = round2(gold_value + making_total + stone_total);
  const gst = computeGst(taxable_value, gstRate, interstate);
  const invoice_total = round2(taxable_value + gst.total);
  const old_gold_value = sum(oldGold, 'value');
  const beforeRound = round2(invoice_total - old_gold_value);
  const net_payable = Math.round(beforeRound);
  return {
    gold_value,
    making_total,
    stone_total,
    taxable_value,
    gst_rate: Number(gstRate),
    cgst: gst.cgst,
    sgst: gst.sgst,
    igst: gst.igst,
    gst_total: gst.total,
    invoice_total,
    old_gold_value,
    round_off: round2(net_payable - beforeRound),
    net_payable,
  };
}

/** Payment status for any payable / receivable. */
export function paymentStatus(total, paid) {
  const t = round2(total);
  const p = round2(paid);
  if (p <= 0) return 'unpaid';
  if (p + 0.005 >= t) return 'paid';
  return 'partial';
}

export function hsnFor(itemType) {
  return itemType === 'bullion' ? HSN.bullion : HSN.ornament;
}
