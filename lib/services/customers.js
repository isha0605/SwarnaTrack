import { notFound, conflict } from '../errors.js';

export async function listCustomers(conn, userId, { q } = {}) {
  const query = conn('customers').where({ user_id: userId }).orderBy('name');
  if (q) query.andWhere((w) => w.where('name', 'like', `%${q}%`).orWhere('phone', 'like', `%${q}%`));
  return query;
}

export async function getCustomer(conn, userId, id) {
  const c = await conn('customers').where({ id, user_id: userId }).first();
  if (!c) throw notFound('Customer');
  return c;
}

function toRow(data) {
  const { aadhaar, ...rest } = data;
  return { ...rest, aadhaar_last4: aadhaar ?? null };
}

export async function createCustomer(conn, userId, data) {
  const [id] = await conn('customers').insert({ ...toRow(data), user_id: userId });
  return getCustomer(conn, userId, id);
}

export async function updateCustomer(conn, userId, id, data) {
  await getCustomer(conn, userId, id);
  const row = toRow(data);
  if (data.aadhaar === null || data.aadhaar === undefined) delete row.aadhaar_last4; // keep existing
  await conn('customers').where({ id, user_id: userId }).update({ ...row, updated_at: conn.fn.now() });
  return getCustomer(conn, userId, id);
}

export async function deleteCustomer(conn, userId, id) {
  await getCustomer(conn, userId, id);
  for (const t of ['sales', 'memos', 'girvi_loans']) {
    const used = await conn(t).where({ customer_id: id, user_id: userId }).first('id');
    if (used) throw conflict('Customer has sales, memos or loans and cannot be deleted');
  }
  await conn('customers').where({ id, user_id: userId }).del();
  return { deleted: true };
}

export async function customerSummary(conn, userId, id) {
  const customer = await getCustomer(conn, userId, id);
  const sales = await conn('sales')
    .where({ user_id: userId, customer_id: id })
    .orderBy('sale_date', 'desc')
    .select('id', 'invoice_no', 'sale_date', 'net_payable', 'paid_amount', 'payment_status');
  const memos = await conn('memos').where({ user_id: userId, customer_id: id }).orderBy('issue_date', 'desc');
  const loans = await conn('girvi_loans').where({ user_id: userId, customer_id: id }).orderBy('start_date', 'desc');
  return { customer, sales, memos, loans };
}
