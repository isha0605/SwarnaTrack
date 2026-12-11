import { ornamentPrice, round3 } from '../pricing.js';
import { todayIST } from '../dates.js';
import { notFound, conflict } from '../errors.js';
import { ratesAsOf } from './rates.js';

export function withLivePrice(orn, rates) {
  const rate = rates[orn.purity];
  if (!rate) return { ...orn, live_rate: null, live_price: null };
  const p = ornamentPrice(orn, rate);
  return { ...orn, live_rate: rate, gold_value: p.gold_value, making_charge: p.making_charge, live_price: p.total };
}

export async function listOrnaments(conn, userId, filters = {}) {
  const q = conn('ornaments').where({ user_id: userId }).orderBy('id', 'desc');
  if (filters.status) q.whereIn('status', String(filters.status).split(','));
  if (filters.purity) q.andWhere('purity', filters.purity);
  if (filters.category) q.andWhere('category', filters.category);
  if (filters.q) {
    const s = `%${filters.q}%`;
    q.andWhere((w) => w.where('tag_no', 'like', s).orWhere('huid', 'like', s).orWhere('name', 'like', s));
  }
  const rows = await q.limit(Math.min(Number(filters.limit) || 500, 2000));
  const rates = await ratesAsOf(conn, userId, todayIST());
  return rows.map((o) => withLivePrice(o, rates));
}

export async function getOrnament(conn, userId, id) {
  const o = await conn('ornaments').where({ id, user_id: userId }).first();
  if (!o) throw notFound('Ornament');
  const rates = await ratesAsOf(conn, userId, todayIST());
  return withLivePrice(o, rates);
}

function normalize(data) {
  return { ...data, net_wt: round3(data.gross_wt - data.stone_wt) };
}

export async function createOrnament(conn, userId, data, extra = {}) {
  const [id] = await conn('ornaments').insert({ ...normalize(data), ...extra, user_id: userId });
  return getOrnament(conn, userId, id);
}

export async function updateOrnament(conn, userId, id, data) {
  const o = await getOrnament(conn, userId, id);
  if (o.status !== 'in_stock') throw conflict(`Only in-stock pieces can be edited (this one is ${o.status.replace('_', ' ')})`);
  await conn('ornaments').where({ id, user_id: userId }).update({ ...normalize(data), updated_at: conn.fn.now() });
  return getOrnament(conn, userId, id);
}

export async function deleteOrnament(conn, userId, id) {
  const o = await getOrnament(conn, userId, id);
  if (o.status !== 'in_stock') throw conflict('Only in-stock pieces can be deleted');
  const used =
    (await conn('sale_items').where({ ornament_id: id }).first('id')) ||
    (await conn('memo_items').where({ ornament_id: id }).first('id')) ||
    (await conn('karigar_receipts').where({ ornament_id: id }).first('id'));
  if (used) throw conflict('This piece has history (memo, sale or karigar receipt) and cannot be deleted');
  await conn('ornaments').where({ id, user_id: userId }).del();
  return { deleted: true };
}

/** Purity x category matrix of net weight and piece count. */
export async function inventoryMatrix(conn, userId, { statuses = ['in_stock'] } = {}) {
  const rows = await conn('ornaments')
    .where({ user_id: userId })
    .whereIn('status', statuses)
    .groupBy('purity', 'category')
    .select('purity', 'category')
    .count({ pieces: '*' })
    .sum({ net_wt: 'net_wt' })
    .sum({ gross_wt: 'gross_wt' });
  return rows.map((r) => ({
    purity: r.purity,
    category: r.category,
    pieces: Number(r.pieces),
    net_wt: round3(r.net_wt),
    gross_wt: round3(r.gross_wt),
  }));
}
