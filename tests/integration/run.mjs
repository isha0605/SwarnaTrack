#!/usr/bin/env node
/**
 * SwarnaTrack API integration tests.
 *
 * Runs against a SEPARATE database (TEST_DB_NAME, default swarnatrack_test):
 *   1. drops & re-runs all migrations on the test DB (never touches DB_NAME)
 *   2. starts `next start` on TEST_PORT (builds first if there is no build),
 *      with DB_NAME pointed at the test DB — or uses TEST_BASE_URL if given
 *   3. exercises the HTTP API and checks the database directly
 *   4. prints a pass/fail table and writes tests/integration/results.md
 *
 * Usage: npm run test:api
 */
import 'dotenv/config';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import knexLib from 'knex';
import baseConfig from '../../knexfile.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const TEST_DB = process.env.TEST_DB_NAME || 'swarnatrack_test';
if (TEST_DB === (process.env.DB_NAME || 'swarnatrack')) {
  console.error('Refusing to run: TEST_DB_NAME must differ from DB_NAME');
  process.exit(2);
}
const PORT = Number(process.env.TEST_PORT || 3100);
const BASE = process.env.TEST_BASE_URL || `http://127.0.0.1:${PORT}`;
const db = knexLib({ ...baseConfig, connection: { ...baseConfig.connection, database: TEST_DB } });

// ---------------------------------------------------------------- helpers
const results = [];
async function test(name, fn) {
  const t0 = Date.now();
  try {
    const note = await fn();
    results.push({ name, ok: true, ms: Date.now() - t0, note: note || '' });
  } catch (e) {
    results.push({ name, ok: false, ms: Date.now() - t0, note: e.message });
  }
}
function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}
function eq(a, b, msg) {
  if (a !== b) throw new Error(`${msg}: expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
}

class Client {
  constructor() { this.cookie = null; }
  async req(method, url, body, extraHeaders = {}) {
    const headers = { ...extraHeaders };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (this.cookie) headers.Cookie = this.cookie;
    const res = await fetch(BASE + url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined, redirect: 'manual' });
    const set = res.headers.get('set-cookie');
    if (set && set.startsWith('st_session=')) this.cookie = set.split(';')[0];
    let data = null;
    const ct = res.headers.get('content-type') || '';
    if (ct.includes('json')) data = await res.json();
    return { status: res.status, data, headers: res.headers };
  }
  get(u) { return this.req('GET', u); }
  post(u, b) { return this.req('POST', u, b ?? {}); }
  put(u, b) { return this.req('PUT', u, b); }
}

async function counts() {
  const out = {};
  for (const t of ['sales', 'sale_items', 'sale_old_gold', 'sale_payments', 'memo_items']) {
    out[t] = Number((await db(t).count({ n: '*' }).first()).n);
  }
  out.counters = JSON.stringify(await db('doc_counters').orderBy(['user_id', 'doc_type', 'fy']));
  return out;
}

async function waitForServer(ms = 120000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    try {
      const r = await fetch(`${BASE}/login`);
      if (r.status < 500) return;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('server did not start');
}

// ---------------------------------------------------------------- setup
async function resetDb() {
  const admin = knexLib({ ...baseConfig, connection: { ...baseConfig.connection, database: undefined } });
  await admin.raw(`CREATE DATABASE IF NOT EXISTS \`${TEST_DB}\` CHARACTER SET utf8mb4`).catch(() => {});
  await admin.destroy();
  await db.migrate.rollback({ directory: path.join(ROOT, 'db/migrations') }, true);
  await db.migrate.latest({ directory: path.join(ROOT, 'db/migrations') });
}

let server = null;
async function startServer() {
  if (process.env.TEST_BASE_URL) return;
  if (!existsSync(path.join(ROOT, '.next', 'BUILD_ID'))) {
    console.log('No production build found — running `next build` …');
    const b = spawnSync('npx', ['next', 'build'], { cwd: ROOT, stdio: 'inherit' });
    if (b.status !== 0) throw new Error('next build failed');
  }
  server = spawn('npx', ['next', 'start', '-p', String(PORT)], {
    cwd: ROOT,
    env: { ...process.env, DB_NAME: TEST_DB, NODE_ENV: 'production', COOKIE_SECURE: 'false' },
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: true,
  });
  server.stderr.on('data', (d) => process.env.TEST_VERBOSE && process.stderr.write(d));
  await waitForServer();
}
function stopServer() {
  if (server) {
    try { process.kill(-server.pid, 'SIGTERM'); } catch { /* already gone */ }
  }
}

// ---------------------------------------------------------------- tests
async function main() {
  console.log(`Test DB: ${TEST_DB}  ·  API: ${BASE}`);
  await resetDb();
  await startServer();

  const anon = new Client();
  const A = new Client();
  const B = new Client();
  const ctx = {};

  // ---------- auth ----------
  await test('Auth: API without a session cookie → 401', async () => {
    eq((await anon.get('/api/sales')).status, 401, 'GET /api/sales');
    eq((await anon.get('/api/dashboard')).status, 401, 'GET /api/dashboard');
  });
  await test('Auth: page without session redirects to /login', async () => {
    const r = await anon.get('/inventory');
    assert([302, 307].includes(r.status), `status ${r.status}`);
    assert((r.headers.get('location') || '').includes('/login'), 'location header');
  });
  await test('Auth: forged / unsigned JWT is rejected (signature verified)', async () => {
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(JSON.stringify({ sub: '1', iss: 'swarnatrack', aud: 'swarnatrack-web', exp: 4102444800 })).toString('base64url');
    const forged = `${header}.${payload}.${Buffer.from('not-the-signature').toString('base64url')}`;
    const none = `${Buffer.from(JSON.stringify({ alg: 'none' })).toString('base64url')}.${payload}.`;
    for (const t of [forged, none]) {
      eq((await anon.req('GET', '/api/sales', undefined, { Cookie: `st_session=${t}` })).status, 401, 'forged token');
    }
  });
  await test('Auth: register two shops, login, bad password → 401', async () => {
    eq((await A.post('/api/auth/register', { name: 'Shop A Owner', email: 'a@test.in', password: 'Passw0rd!', shop_name: 'Shop A' })).status, 201, 'register A');
    eq((await B.post('/api/auth/register', { name: 'Shop B Owner', email: 'b@test.in', password: 'Passw0rd!', shop_name: 'Shop B' })).status, 201, 'register B');
    eq((await anon.post('/api/auth/register', { name: 'Dup', email: 'a@test.in', password: 'Passw0rd!' })).status, 409, 'duplicate email');
    eq((await new Client().post('/api/auth/login', { email: 'a@test.in', password: 'wrong-pass' })).status, 401, 'bad password');
    const fresh = new Client();
    eq((await fresh.post('/api/auth/login', { email: 'a@test.in', password: 'Passw0rd!' })).status, 200, 'login');
    eq((await fresh.get('/api/auth/me')).data.user.email, 'a@test.in', 'me');
    const hash = (await db('users').where({ email: 'a@test.in' }).first()).password_hash;
    assert(hash.startsWith('$2'), 'password stored as bcrypt hash');
  });

  // ---------- setup data for shop A ----------
  await test('Setup: rates, customers, ornaments, bullion lot (Zod validated)', async () => {
    const rates = (r24) => [
      { purity: '24K', rate_per_gram: r24 }, { purity: '22K', rate_per_gram: Math.round(r24 * 0.9167) },
      { purity: '18K', rate_per_gram: Math.round(r24 * 0.75) }, { purity: '14K', rate_per_gram: Math.round(r24 * 0.585) },
    ];
    eq((await A.post('/api/rates', { rate_date: '2026-11-01', rates: rates(13000) })).status, 201, 'rates 1');
    eq((await A.post('/api/rates', { rate_date: '2026-12-01', rates: rates(13200) })).status, 201, 'rates 2');
    eq((await A.post('/api/rates', { rate_date: '2026-12-01', rates: [{ purity: '24K', rate_per_gram: 13200 }] })).status, 201, 'upsert same date');
    eq(Number((await db('gold_rates').where({ rate_date: '2026-12-01' }).count({ n: '*' }).first()).n), 4, 'unique per user+date+purity');
    const cur = await A.get('/api/rates/current?date=2026-11-20');
    eq(cur.data.rates['24K'], 13000, 'latest rate on or before date');

    const c1 = await A.post('/api/customers', { name: 'Asha Patil', phone: '9876543210', state: 'Maharashtra', pan: 'abcpe1234f', aadhaar: '1234 5678 9012' });
    eq(c1.status, 201, 'customer');
    eq(c1.data.aadhaar_last4, '9012', 'only last 4 Aadhaar digits stored');
    const raw = await db('customers').where({ id: c1.data.id }).first();
    assert(!JSON.stringify(raw).includes('123456789012'), 'full Aadhaar never stored');
    ctx.cust = c1.data;
    ctx.custGJ = (await A.post('/api/customers', { name: 'Ravi Shah', phone: '9825012345', state: 'Gujarat', gstin: '24AAKCS5678J1Z9' })).data;
    ctx.cust2 = (await A.post('/api/customers', { name: 'Meera Rao', phone: '9845012345', state: 'Maharashtra' })).data;
    eq((await A.post('/api/customers', { name: 'Bad', phone: '12345', state: 'Maharashtra' })).status, 400, 'invalid phone');

    const mk = (tag, huid, extra = {}) => A.post('/api/ornaments', {
      tag_no: tag, huid, name: `Piece ${tag}`, category: 'Ring', purity: '22K', gross_wt: 10.5, stone_wt: 0.5, net_wt: 10,
      making_type: 'per_gram', making_value: 500, stone_value: 1000, ...extra,
    });
    ctx.orn = [];
    for (let i = 1; i <= 12; i++) {
      const r = await mk(`T${i}`, `HU${String(i).padStart(4, '0')}`);
      eq(r.status, 201, `ornament ${i}`);
      ctx.orn.push(r.data);
    }
    eq((await mk('T99', 'HUBAD1', { net_wt: 9 })).status, 400, 'net ≠ gross − stone refused');
    eq((await mk('T98', 'HU-1')).status, 400, 'invalid HUID refused');
    eq((await mk('T1', 'HUZZZZ')).status, 409, 'duplicate tag_no refused');
    eq((await mk('T97', 'HU0001')).status, 409, 'duplicate HUID refused');

    const lot = await A.post('/api/bullion', { lot_no: 'L1', supplier_name: 'Test Refinery', purity: '24K', total_wt: 100, cost_per_gram: 12000, purchase_date: '2026-11-01' });
    eq(lot.status, 201, 'lot');
    eq(lot.data.remaining_wt, 100, 'remaining = total');
    ctx.lot = lot.data;
    const m = await A.get('/api/ornaments/matrix');
    const cell = m.data.cells.find((c) => c.purity === '22K' && c.category === 'Ring');
    eq(cell.pieces, 12, 'matrix count');
    eq(cell.net_wt, 120, 'matrix net weight');
  });

  // ---------- cross-shop isolation ----------
  await test('Multi-tenant: shop B gets 404 for every shop-A record', async () => {
    const urls = [
      `/api/customers/${ctx.cust.id}`, `/api/ornaments/${ctx.orn[0].id}`, `/api/bullion/${ctx.lot.id}`,
    ];
    for (const u of urls) eq((await B.get(u)).status, 404, `GET ${u}`);
    eq((await B.put(`/api/ornaments/${ctx.orn[0].id}`, { tag_no: 'X', huid: 'XXXXXX', category: 'Ring', purity: '22K', gross_wt: 1, stone_wt: 0, net_wt: 1, making_type: 'fixed', making_value: 0, stone_value: 0 })).status, 404, 'PUT ornament');
    eq((await B.post(`/api/bullion/${ctx.lot.id}/payments`, { amount: 1, paid_on: '2026-12-01' })).status, 404, 'pay A lot');
    await B.post('/api/rates', { rate_date: '2026-12-01', rates: [{ purity: '22K', rate_per_gram: 12000 }] });
    eq((await B.post('/api/sales', { customer_id: ctx.cust.id, sale_date: '2026-12-05', payment_mode: 'cash', items: [{ type: 'ornament', ornament_id: ctx.orn[0].id }] })).status, 404, 'sell with A customer');
    const bc = (await B.post('/api/customers', { name: 'B Cust', phone: '9811111111', state: 'Delhi' })).data;
    eq((await B.post('/api/sales', { customer_id: bc.id, sale_date: '2026-12-05', payment_mode: 'cash', items: [{ type: 'ornament', ornament_id: ctx.orn[0].id }] })).status, 404, 'sell A ornament');
    eq((await B.post('/api/memos', { customer_id: bc.id, issue_date: '2026-12-05', due_date: '2026-12-10', ornament_ids: [ctx.orn[0].id] })).status, 404, 'memo A ornament');
    eq((await B.get('/api/ornaments')).data.length, 0, 'B lists no ornaments');
    eq((await B.get('/api/customers')).data.length, 1, 'B lists only own customer');
    eq((await db('ornaments').where({ id: ctx.orn[0].id }).first()).status, 'in_stock', 'A ornament untouched');
  });

  // ---------- memo ----------
  await test('Memo: items go on_memo; double-booking and selling to others refused', async () => {
    const m = await A.post('/api/memos', { customer_id: ctx.cust.id, issue_date: '2026-12-02', due_date: '2026-12-09', ornament_ids: [ctx.orn[0].id, ctx.orn[1].id] });
    eq(m.status, 201, 'create memo');
    ctx.memo = m.data;
    eq((await A.get(`/api/ornaments/${ctx.orn[0].id}`)).data.status, 'on_memo', 'status on_memo');
    const before = await counts();
    const dup = await A.post('/api/memos', { customer_id: ctx.cust2.id, issue_date: '2026-12-02', due_date: '2026-12-09', ornament_ids: [ctx.orn[2].id, ctx.orn[0].id] });
    eq(dup.status, 409, 'second memo with same piece');
    eq((await A.get(`/api/ornaments/${ctx.orn[2].id}`)).data.status, 'in_stock', 'other piece of refused memo untouched');
    const sell = await A.post('/api/sales', { customer_id: ctx.cust2.id, sale_date: '2026-12-05', payment_mode: 'cash', items: [{ type: 'ornament', ornament_id: ctx.orn[0].id }] });
    eq(sell.status, 409, 'sale of memo piece to someone else');
    const after = await counts();
    eq(JSON.stringify(after), JSON.stringify(before), 'no rows left by refused memo/sale');
  });

  await test('Memo: return a line → in_stock; convert a line → sale, memo converted', async () => {
    const memo = (await A.get(`/api/memos/${ctx.memo.id}`)).data;
    const [l0, l1] = memo.items;
    eq((await A.post(`/api/memos/${ctx.memo.id}/return`, { memo_item_ids: [l0.id], returned_on: '2026-12-03' })).status, 200, 'return');
    eq((await A.get(`/api/ornaments/${l0.ornament_id}`)).data.status, 'in_stock', 'returned piece in stock');
    eq((await A.post(`/api/memos/${ctx.memo.id}/return`, { memo_item_ids: [l0.id] })).status, 409, 'cannot return twice');
    const s = await A.post('/api/sales', { customer_id: ctx.cust.id, memo_id: ctx.memo.id, sale_date: '2026-12-04', payment_mode: 'online', items: [{ type: 'ornament', ornament_id: l1.ornament_id }] });
    eq(s.status, 201, 'convert to sale');
    const after = (await A.get(`/api/memos/${ctx.memo.id}`)).data;
    eq(after.status, 'converted', 'memo status');
    eq(after.items.find((i) => i.id === l1.id).status, 'converted', 'line status');
    eq((await A.get(`/api/ornaments/${l1.ornament_id}`)).data.status, 'sold', 'piece sold');
    ctx.firstOnline = s.data;
  });

  // ---------- bullion ----------
  await test('Bullion: partial sale by gram updates remaining_wt', async () => {
    const s = await A.post('/api/sales', { customer_id: ctx.cust.id, sale_date: '2026-12-05', payment_mode: 'online', items: [{ type: 'bullion', lot_id: ctx.lot.id, weight: 12.345 }] });
    eq(s.status, 201, 'sale');
    const lot = (await A.get(`/api/bullion/${ctx.lot.id}`)).data;
    eq(lot.remaining_wt, 87.655, 'remaining 100 − 12.345');
    const item = await db('sale_items').where({ sale_id: s.data.id }).first();
    eq(item.hsn, '7108', 'bullion HSN');
    eq(item.gold_value, 162954, '12.345 g × ₹13,200');
  });

  await test('Oversell refused → 409 and ZERO rows left behind', async () => {
    const before = await counts();
    const lotBefore = await db('bullion_lots').where({ id: ctx.lot.id }).first();
    const r = await A.post('/api/sales', {
      customer_id: ctx.cust.id, sale_date: '2026-12-05', payment_mode: 'cash',
      items: [{ type: 'ornament', ornament_id: ctx.orn[3].id }, { type: 'bullion', lot_id: ctx.lot.id, weight: 500 }],
      old_gold: [{ description: 'old ring', gross_wt: 2, touch_pct: 91.6 }], payment: { amount: 1000, mode: 'cash' },
    });
    eq(r.status, 409, 'oversell status');
    assert(/Insufficient stock/.test(r.data.error), 'error message');
    eq(JSON.stringify(await counts()), JSON.stringify(before), 'sales/items/payments/counters unchanged');
    eq((await db('bullion_lots').where({ id: ctx.lot.id }).first()).remaining_wt, lotBefore.remaining_wt, 'lot unchanged');
    eq((await db('ornaments').where({ id: ctx.orn[3].id }).first()).status, 'in_stock', 'ornament still in stock');
    // two lines that together exceed the lot are also refused
    const r2 = await A.post('/api/sales', { customer_id: ctx.cust.id, sale_date: '2026-12-05', payment_mode: 'cash', items: [{ type: 'bullion', lot_id: ctx.lot.id, weight: 50 }, { type: 'bullion', lot_id: ctx.lot.id, weight: 40 }] });
    eq(r2.status, 409, 'aggregate oversell');
    // selling an already-sold piece
    const sold = ctx.memo && (await db('ornaments').where({ status: 'sold' }).first());
    eq((await A.post('/api/sales', { customer_id: ctx.cust.id, sale_date: '2026-12-05', payment_mode: 'cash', items: [{ type: 'ornament', ornament_id: sold.id }] })).status, 409, 'already sold');
    eq(JSON.stringify(await counts()), JSON.stringify(before), 'still zero rows');
    // DB CHECK constraint is a last line of defence
    let threw = false;
    try { await db('bullion_lots').where({ id: ctx.lot.id }).update({ remaining_wt: -1 }); } catch { threw = true; }
    assert(threw, 'CHECK constraint blocks negative remaining_wt');
  });

  // ---------- invoices ----------
  await test('Invoice numbering: per mode + FY, gap-free, SJ/C/<seq>/2026-27', async () => {
    const sale = (o, mode, date = '2026-12-06') => A.post('/api/sales', { customer_id: ctx.cust.id, sale_date: date, payment_mode: mode, items: [{ type: 'ornament', ornament_id: o.id }] });
    const c1 = await sale(ctx.orn[3], 'cash');
    const c2 = await sale(ctx.orn[4], 'cash');
    const o2 = await sale(ctx.orn[5], 'online');
    eq(c1.data.invoice_no, 'SJ/C/1/2026-27', 'first cash');
    eq(c2.data.invoice_no, 'SJ/C/2/2026-27', 'second cash');
    eq(o2.data.invoice_no, 'SJ/O/3/2026-27', 'online continues own series');
    eq(ctx.firstOnline.invoice_no, 'SJ/O/1/2026-27', 'online #1');
  });

  await test('Invoice numbering: 5 simultaneous sales get distinct consecutive numbers', async () => {
    const rs = await Promise.all([6, 7, 8, 9, 10].map((i) => A.post('/api/sales', { customer_id: ctx.cust.id, sale_date: '2026-12-07', payment_mode: 'cash', items: [{ type: 'ornament', ornament_id: ctx.orn[i].id }] })));
    rs.forEach((r) => eq(r.status, 201, 'concurrent sale'));
    const seqs = rs.map((r) => Number(r.data.invoice_no.split('/')[2])).sort((a, b) => a - b);
    eq(JSON.stringify(seqs), JSON.stringify([3, 4, 5, 6, 7]), 'sequence');
  });

  await test('Invoice numbering: duplicate (user, mode, FY, seq) refused by unique index', async () => {
    const s = await db('sales').where({ invoice_no: 'SJ/C/1/2026-27' }).first();
    const { id, invoice_no, ...rest } = s;
    let code = null;
    try { await db('sales').insert({ ...rest, invoice_no: 'SJ/C/1-dup' }); } catch (e) { code = e.code; }
    eq(code, 'ER_DUP_ENTRY', 'unique index');
    void id; void invoice_no;
  });

  await test('FY rollover: 31 Mar → 2026-27, 1 Apr → SJ/C/1/2027-28', async () => {
    const free = await db('ornaments').where({ status: 'in_stock', user_id: ctx.cust.user_id }).orderBy('id');
    const a = await A.post('/api/sales', { customer_id: ctx.cust.id, sale_date: '2027-03-31', payment_mode: 'cash', items: [{ type: 'ornament', ornament_id: free[0].id }] });
    const b = await A.post('/api/sales', { customer_id: ctx.cust.id, sale_date: '2027-04-01', payment_mode: 'cash', items: [{ type: 'ornament', ornament_id: free[1].id }] });
    eq(a.data.invoice_no, 'SJ/C/8/2026-27', '31 March');
    eq(b.data.invoice_no, 'SJ/C/1/2027-28', '1 April');
  });

  // ---------- GST ----------
  await test('GST: CGST+SGST intra-state, IGST inter-state, old gold after GST, rupee round-off', async () => {
    const o = await A.post('/api/ornaments', { tag_no: 'G1', huid: 'GST001', category: 'Chain', purity: '22K', gross_wt: 20, stone_wt: 0, net_wt: 20, making_type: 'percent', making_value: 10, stone_value: 0 });
    const o2 = await A.post('/api/ornaments', { tag_no: 'G2', huid: 'GST002', category: 'Chain', purity: '22K', gross_wt: 20, stone_wt: 0, net_wt: 20, making_type: 'percent', making_value: 10, stone_value: 0 });
    const rate22 = Math.round(13200 * 0.9167); // 12100
    const intra = (await A.post('/api/sales', { customer_id: ctx.cust.id, sale_date: '2026-12-08', payment_mode: 'online', items: [{ type: 'ornament', ornament_id: o.data.id }], old_gold: [{ description: 'old chain', gross_wt: 5.123, touch_pct: 91.6, rate: 13000 }] })).data;
    const taxable = 20 * rate22 * 1.1;
    eq(intra.taxable_value, taxable, 'taxable = gold + making');
    eq(intra.cgst, intra.sgst, 'CGST = SGST');
    eq(intra.igst, 0, 'no IGST');
    eq(Math.round((intra.cgst + intra.sgst) * 100) / 100, Math.round(taxable * 3) / 100, '3% GST');
    const oldv = Math.round(Math.round(5.123 * 0.916 * 1000) / 1000 * 13000 * 100) / 100;
    eq(intra.old_gold_value, oldv, 'old gold value from fine weight');
    eq(intra.net_payable, Math.round(intra.invoice_total - oldv), 'deducted after GST and rounded');
    assert(Number.isInteger(intra.net_payable), 'integer rupees');
    const inter = (await A.post('/api/sales', { customer_id: ctx.custGJ.id, sale_date: '2026-12-08', payment_mode: 'online', items: [{ type: 'ornament', ornament_id: o2.data.id }] })).data;
    eq(inter.cgst + inter.sgst, 0, 'no CGST/SGST inter-state');
    eq(inter.igst, Math.round(taxable * 3) / 100, 'IGST 3%');
    const inv = (await A.get(`/api/sales/${intra.id}`)).data;
    assert(/^Rupees .* Only$/.test(inv.amount_in_words), 'amount in words');
    ctx.gstSale = intra;
  });

  await test('Sale payments: instalments partial → paid, overpayment refused', async () => {
    const s = ctx.gstSale;
    const p1 = await A.post(`/api/sales/${s.id}/payments`, { amount: 10000, paid_on: '2026-12-08', mode: 'upi' });
    eq(p1.data.payment_status, 'partial', 'partial');
    eq((await A.post(`/api/sales/${s.id}/payments`, { amount: s.net_payable, paid_on: '2026-12-09' })).status, 400, 'overpay refused');
    const p2 = await A.post(`/api/sales/${s.id}/payments`, { amount: s.net_payable - 10000, paid_on: '2026-12-09' });
    eq(p2.data.payment_status, 'paid', 'paid');
    eq((await A.post(`/api/sales/${s.id}/payments`, { amount: 1, paid_on: '2026-12-09' })).status, 409, 'already paid');
  });

  // ---------- supplier payments ----------
  await test('Supplier payments: partial → paid, overpayment refused', async () => {
    const lot = (await A.post('/api/bullion', { lot_no: 'L2', supplier_name: 'Pay Test', purity: '24K', total_wt: 10, cost_per_gram: 12500, purchase_date: '2026-12-01' })).data;
    eq(lot.total_cost, 125000, 'total cost');
    eq(lot.payment_status, 'unpaid', 'unpaid');
    const p1 = await A.post(`/api/bullion/${lot.id}/payments`, { amount: 62500, paid_on: '2026-12-02', mode: 'bank' });
    eq(p1.data.payment_status, 'partial', 'partial');
    const over = await A.post(`/api/bullion/${lot.id}/payments`, { amount: 62500.01, paid_on: '2026-12-03' });
    eq(over.status, 400, 'overpayment');
    eq(Number((await db('supplier_payments').where({ lot_id: lot.id }).count({ n: '*' }).first()).n), 1, 'refused payment not stored');
    const p2 = await A.post(`/api/bullion/${lot.id}/payments`, { amount: 62500, paid_on: '2026-12-03' });
    eq(p2.data.payment_status, 'paid', 'paid');
    eq((await A.post(`/api/bullion/${lot.id}/payments`, { amount: 1, paid_on: '2026-12-03' })).status, 409, 'already paid');
  });

  // ---------- karigar ----------
  await test('Karigar: issue from lot, receive ornaments, balance = issued − received − wastage', async () => {
    const k = (await A.post('/api/karigars', { name: 'Test Karigar' })).data;
    const lotBefore = (await A.get(`/api/bullion/${ctx.lot.id}`)).data.remaining_wt;
    const job = await A.post('/api/karigar-jobs', { karigar_id: k.id, lot_id: ctx.lot.id, purity: '22K', issue_date: '2026-12-05', issued_wt: 50, labour_rate: 300, wastage_pct: 2 });
    eq(job.status, 201, 'issue');
    eq((await A.get(`/api/bullion/${ctx.lot.id}`)).data.remaining_wt, Math.round((lotBefore - 50) * 1000) / 1000, 'lot reduced by 50 g');
    const r1 = await A.post(`/api/karigar-jobs/${job.data.id}/receipts`, { received_date: '2026-12-10', tag_no: 'K1', huid: 'KAR001', category: 'Bangle', gross_wt: 20, stone_wt: 0, making_type: 'per_gram', making_value: 600 });
    eq(r1.status, 201, 'receive');
    eq(r1.data.fine_wt, 18.32, 'fine = 20 × 0.916');
    eq(r1.data.wastage_fine, 0.366, 'wastage 2%');
    const orn = (await A.get(`/api/ornaments/${r1.data.ornament_id}`)).data;
    eq(orn.source, 'karigar', 'ornament source');
    eq(orn.status, 'in_stock', 'in stock');
    const ledger = (await A.get(`/api/karigars/${k.id}`)).data;
    eq(ledger.summary.fine_issued, 49.95, 'fine issued 50 × 0.999');
    eq(ledger.summary.balance, 31.264, 'balance 49.95 − 18.32 − 0.366');
    eq(ledger.bill.labour, 6000, 'labour 20 g × 300');
    eq(ledger.bill.gst, 300, '5% GST on labour');
    const over = await A.post(`/api/karigar-jobs/${job.data.id}/receipts`, { received_date: '2026-12-10', tag_no: 'K2', huid: 'KAR002', category: 'Bangle', gross_wt: 40, stone_wt: 0, making_type: 'fixed', making_value: 0 });
    eq(over.status, 409, 'cannot receive more fine than issued');
    eq(await db('ornaments').where({ tag_no: 'K2' }).first(), undefined, 'no ornament left behind');
    const tooMuch = await A.post('/api/karigar-jobs', { karigar_id: k.id, lot_id: ctx.lot.id, purity: '22K', issue_date: '2026-12-05', issued_wt: 1000, labour_rate: 300, wastage_pct: 2 });
    eq(tooMuch.status, 409, 'cannot issue more than lot has');
  });

  // ---------- girvi ----------
  await test('Girvi: LTV limit, daily interest, interest-first allocation, release', async () => {
    const items = [{ description: 'Chain', purity: '22K', gross_wt: 20, net_wt: 20 }]; // 20 × 12100 = 242000
    const tooBig = await A.post('/api/girvi', { customer_id: ctx.cust.id, start_date: '2026-12-01', principal: 181501, interest_rate_pm: 1.5, items });
    eq(tooBig.status, 400, 'principal > 75% of valuation');
    eq(Number((await db('girvi_loans').count({ n: '*' }).first()).n), 0, 'no loan row left');
    const ok = await A.post('/api/girvi', { customer_id: ctx.cust.id, start_date: '2026-12-01', principal: 180000, interest_rate_pm: 1.5, items });
    eq(ok.status, 201, 'loan at limit');
    eq(ok.data.valuation, 242000, 'valuation');
    const id = ok.data.id;
    const pos = (await A.get(`/api/girvi/${id}?as_of=2026-12-31`)).data.position;
    eq(pos.interestOutstanding, 2700, '30 days × 180000 × 1.5%/30');
    const p = await A.post(`/api/girvi/${id}/payments`, { paid_on: '2026-12-31', amount: 12700, mode: 'cash' });
    eq(p.data.interest_component, 2700, 'interest first');
    eq(p.data.principal_component, 10000, 'then principal');
    const pos2 = (await A.get(`/api/girvi/${id}?as_of=2027-01-10`)).data.position;
    eq(pos2.principalOutstanding, 170000, 'principal reduced');
    eq(pos2.interestOutstanding, 850, '10 days on 170000');
    eq((await A.post(`/api/girvi/${id}/payments`, { paid_on: '2027-01-10', amount: 999999 })).status, 400, 'overpayment refused');
    eq((await B.get(`/api/girvi/${id}`)).status, 404, 'other shop 404');
    const rel = await A.post(`/api/girvi/${id}/release`, { paid_on: '2027-01-10', mode: 'cash' });
    eq(rel.data.status, 'released', 'released');
    eq(rel.data.amount, 170850, 'settled principal + interest');
    eq((await A.post(`/api/girvi/${id}/payments`, { paid_on: '2027-01-11', amount: 1 })).status, 409, 'no payments after release');
  });

  // ---------- dashboard & reports ----------
  await test('Dashboard + Excel reports respond for the shop', async () => {
    const d = await A.get('/api/dashboard');
    eq(d.status, 200, 'dashboard');
    assert(d.data.chart.length === 6, '6-month chart');
    for (const t of ['sales', 'stock', 'karigar']) {
      const r = await A.req('GET', `/api/reports/${t}?from=2026-04-01&to=2027-03-31`);
      eq(r.status, 200, `${t} report`);
      assert((r.headers.get('content-type') || '').includes('spreadsheetml'), `${t} is xlsx`);
    }
    eq((await A.get('/api/reports/sales?from=2027-01-01&to=2026-01-01')).status, 400, 'bad range');
  });
}

function printTable() {
  const w = Math.max(...results.map((r) => r.name.length), 10);
  const line = `+-----+${'-'.repeat(w + 2)}+--------+--------+`;
  console.log(`\n${line}\n| #   | ${'Test'.padEnd(w)} | Result |   ms   |\n${line}`);
  results.forEach((r, i) => {
    console.log(`| ${String(i + 1).padEnd(3)} | ${r.name.padEnd(w)} | ${r.ok ? ' PASS ' : ' FAIL '} | ${String(r.ms).padStart(6)} |`);
    if (!r.ok) console.log(`|     |   ↳ ${r.note}`);
  });
  const passed = results.filter((r) => r.ok).length;
  console.log(`${line}\n${passed}/${results.length} passed\n`);
  const md = [
    `# API integration test results`, '', `Run: ${new Date().toISOString()} against database \`${TEST_DB}\``, '',
    '| # | Test | Result | Time (ms) |', '|---|------|--------|-----------|',
    ...results.map((r, i) => `| ${i + 1} | ${r.name} | ${r.ok ? '✅ PASS' : `❌ FAIL — ${r.note.replace(/\|/g, '/')}`} | ${r.ms} |`),
    '', `**${passed}/${results.length} passed**`, '',
  ].join('\n');
  writeFileSync(path.join(ROOT, 'tests/integration/results.md'), md);
  return passed === results.length;
}

main()
  .catch((e) => {
    console.error('Fatal:', e);
    results.push({ name: 'Runner', ok: false, ms: 0, note: e.message });
  })
  .finally(async () => {
    const ok = printTable();
    stopServer();
    await db.destroy();
    process.exit(ok ? 0 : 1);
  });
