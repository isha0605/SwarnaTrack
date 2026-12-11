import { withTransaction } from '../db.js';
import { notFound, conflict, badRequest } from '../errors.js';
import { financialYear } from '../invoice.js';
import { todayIST } from '../dates.js';
import { round3 } from '../pricing.js';
import { nextSeq } from './counters.js';
import { withLivePrice } from './ornaments.js';
import { ratesAsOf } from './rates.js';

/** Memo status follows its lines: any on memo -> active; else converted if any sold; else returned. */
export async function refreshMemoStatus(trx, userId, memoId) {
  const items = await trx('memo_items').where({ memo_id: memoId, user_id: userId }).select('status');
  let status = 'returned';
  if (items.some((i) => i.status === 'on_memo')) status = 'active';
  else if (items.some((i) => i.status === 'converted')) status = 'converted';
  await trx('memos').where({ id: memoId, user_id: userId }).update({ status, updated_at: trx.fn.now() });
  return status;
}

export async function listMemos(conn, userId, { status } = {}) {
  const q = conn('memos as m')
    .join('customers as c', 'c.id', 'm.customer_id')
    .leftJoin('memo_items as mi', 'mi.memo_id', 'm.id')
    .leftJoin('ornaments as o', 'o.id', 'mi.ornament_id')
    .where('m.user_id', userId)
    .groupBy('m.id')
    .orderBy('m.issue_date', 'desc')
    .orderBy('m.id', 'desc')
    .select('m.*', 'c.name as customer_name', 'c.phone as customer_phone')
    .count({ item_count: 'mi.id' })
    .select(conn.raw("SUM(CASE WHEN mi.status = 'on_memo' THEN 1 ELSE 0 END) AS open_count"))
    .select(conn.raw("SUM(CASE WHEN mi.status = 'on_memo' THEN o.net_wt ELSE 0 END) AS open_wt"))
    .sum({ total_wt: 'o.net_wt' });
  if (status) q.andWhere('m.status', status);
  const today = todayIST();
  return (await q).map((m) => ({
    ...m,
    item_count: Number(m.item_count),
    open_count: Number(m.open_count || 0),
    open_wt: round3(m.open_wt || 0),
    total_wt: round3(m.total_wt || 0),
    overdue: m.status === 'active' && m.due_date < today,
  }));
}

export async function getMemo(conn, userId, id) {
  const memo = await conn('memos as m')
    .join('customers as c', 'c.id', 'm.customer_id')
    .where({ 'm.id': id, 'm.user_id': userId })
    .first('m.*', 'c.name as customer_name', 'c.phone as customer_phone', 'c.state as customer_state');
  if (!memo) throw notFound('Memo');
  const rates = await ratesAsOf(conn, userId, todayIST());
  const items = await conn('memo_items as mi')
    .join('ornaments as o', 'o.id', 'mi.ornament_id')
    .leftJoin('sales as s', 's.id', 'mi.sale_id')
    .where({ 'mi.memo_id': id, 'mi.user_id': userId })
    .select(
      'mi.id', 'mi.status', 'mi.sale_id', 'mi.closed_on', 's.invoice_no',
      'o.id as ornament_id', 'o.tag_no', 'o.huid', 'o.name', 'o.category', 'o.purity', 'o.gross_wt',
      'o.stone_wt', 'o.net_wt', 'o.making_type', 'o.making_value', 'o.stone_value'
    );
  return { ...memo, overdue: memo.status === 'active' && memo.due_date < todayIST(), items: items.map((i) => withLivePrice(i, rates)) };
}

/** Put ornaments on approval. Every piece must be in stock (row-locked). */
export async function createMemo(conn, userId, data) {
  return withTransaction(conn, async (trx) => {
    const customer = await trx('customers').where({ id: data.customer_id, user_id: userId }).first('id');
    if (!customer) throw notFound('Customer');
    const orns = await trx('ornaments').whereIn('id', data.ornament_ids).andWhere('user_id', userId).forUpdate();
    if (orns.length !== data.ornament_ids.length) throw notFound('Ornament');
    const busy = orns.filter((o) => o.status !== 'in_stock');
    if (busy.length) {
      throw conflict(
        `Not available: ${busy.map((o) => `${o.tag_no} (${o.status.replace('_', ' ')})`).join(', ')}`,
        busy.map((o) => ({ ornament_id: o.id, status: o.status }))
      );
    }
    // --- validated: now write ---
    const fy = financialYear(data.issue_date);
    const seq = await nextSeq(trx, userId, 'memo', fy);
    const memo_no = `AM/${seq}/${fy}`;
    const [memoId] = await trx('memos').insert({
      user_id: userId,
      memo_no,
      customer_id: data.customer_id,
      issue_date: data.issue_date,
      due_date: data.due_date,
      notes: data.notes,
      status: 'active',
    });
    await trx('memo_items').insert(
      data.ornament_ids.map((oid) => ({ user_id: userId, memo_id: memoId, ornament_id: oid, status: 'on_memo' }))
    );
    const n = await trx('ornaments')
      .whereIn('id', data.ornament_ids)
      .andWhere({ user_id: userId, status: 'in_stock' })
      .update({ status: 'on_memo', updated_at: trx.fn.now() });
    if (n !== data.ornament_ids.length) throw conflict('Stock changed while creating the memo, please retry');
    return { id: memoId, memo_no };
  });
}

/** Return memo lines to stock. */
export async function returnMemoItems(conn, userId, memoId, { memo_item_ids, returned_on }) {
  return withTransaction(conn, async (trx) => {
    const memo = await trx('memos').where({ id: memoId, user_id: userId }).forUpdate().first();
    if (!memo) throw notFound('Memo');
    const items = await trx('memo_items')
      .whereIn('id', memo_item_ids)
      .andWhere({ memo_id: memoId, user_id: userId })
      .forUpdate();
    if (items.length !== memo_item_ids.length) throw notFound('Memo item');
    const closed = items.filter((i) => i.status !== 'on_memo');
    if (closed.length) throw conflict('Some lines are already returned or converted');
    const on = returned_on || todayIST();
    if (on < memo.issue_date) throw badRequest('Return date cannot be before the memo date');
    const ornamentIds = items.map((i) => i.ornament_id);
    await trx('ornaments').whereIn('id', ornamentIds).andWhere({ user_id: userId }).forUpdate();
    await trx('memo_items').whereIn('id', memo_item_ids).update({ status: 'returned', closed_on: on, updated_at: trx.fn.now() });
    await trx('ornaments')
      .whereIn('id', ornamentIds)
      .andWhere({ user_id: userId, status: 'on_memo' })
      .update({ status: 'in_stock', updated_at: trx.fn.now() });
    const status = await refreshMemoStatus(trx, userId, memoId);
    return { memo_id: memoId, returned: memo_item_ids.length, status };
  });
}
