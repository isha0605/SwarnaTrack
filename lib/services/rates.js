import { PURITIES } from '../constants.js';
import { notFound } from '../errors.js';

/** Latest rate on or before `date` for every purity: { '24K': 13250, ... } */
export async function ratesAsOf(conn, userId, date) {
  const rows = await conn('gold_rates as g')
    .select('g.purity', 'g.rate_per_gram', 'g.rate_date')
    .where('g.user_id', userId)
    .whereRaw(
      'g.rate_date = (SELECT MAX(r.rate_date) FROM gold_rates r WHERE r.user_id = g.user_id AND r.purity = g.purity AND r.rate_date <= ?)',
      [date]
    );
  const out = {};
  const dates = {};
  for (const r of rows) {
    out[r.purity] = Number(r.rate_per_gram);
    dates[r.purity] = r.rate_date;
  }
  return Object.defineProperty(out, '_dates', { value: dates, enumerable: false });
}

export async function listRates(conn, userId, { from, to } = {}) {
  const q = conn('gold_rates').where({ user_id: userId }).orderBy([{ column: 'rate_date', order: 'desc' }]);
  if (from) q.andWhere('rate_date', '>=', from);
  if (to) q.andWhere('rate_date', '<=', to);
  const rows = await q.limit(400 * PURITIES.length);
  // pivot by date
  const byDate = new Map();
  for (const r of rows) {
    if (!byDate.has(r.rate_date)) byDate.set(r.rate_date, { rate_date: r.rate_date });
    byDate.get(r.rate_date)[r.purity] = Number(r.rate_per_gram);
  }
  return [...byDate.values()];
}

/** Insert or update the rates for one date (unique per user + date + purity). */
export async function saveRates(conn, userId, { rate_date, rates }) {
  const rows = rates.map((r) => ({ user_id: userId, rate_date, purity: r.purity, rate_per_gram: r.rate_per_gram }));
  await conn('gold_rates').insert(rows).onConflict(['user_id', 'rate_date', 'purity']).merge(['rate_per_gram', 'updated_at']);
  return { rate_date, saved: rows.length };
}

export async function deleteRatesForDate(conn, userId, date) {
  const n = await conn('gold_rates').where({ user_id: userId, rate_date: date }).del();
  if (!n) throw notFound('Rates for that date');
  return { deleted: n };
}
