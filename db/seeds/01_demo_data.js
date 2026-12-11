/**
 * Realistic demo data for two shops. Everything is created through the same
 * service functions the API uses, so stock, invoice numbers and balances are
 * consistent. Dates are relative to "today" (India time).
 *
 *   demo@swarnatrack.in  / Demo@1234   - Shree Swarna Jewellers (main demo)
 *   other@swarnatrack.in / Demo@1234   - a second shop (multi-tenant check)
 */
import bcrypt from 'bcryptjs';
import { todayIST, addDays } from '../../lib/dates.js';
import { round2 } from '../../lib/pricing.js';
import { CATEGORIES } from '../../lib/constants.js';
import { saveRates } from '../../lib/services/rates.js';
import { createCustomer } from '../../lib/services/customers.js';
import { createOrnament } from '../../lib/services/ornaments.js';
import { createLot, addSupplierPayment } from '../../lib/services/bullion.js';
import { createMemo, returnMemoItems } from '../../lib/services/memos.js';
import { createSale, addSalePayment } from '../../lib/services/sales.js';
import { createKarigar, issueJob, receiveAgainstJob } from '../../lib/services/karigar.js';
import { createLoan, payLoan, releaseLoan } from '../../lib/services/girvi.js';

const TABLES = [
  'girvi_payments', 'girvi_items', 'girvi_loans', 'memo_items', 'sale_payments', 'sale_old_gold',
  'sale_items', 'sales', 'memos', 'karigar_receipts', 'ornaments', 'karigar_jobs', 'karigars',
  'supplier_payments', 'bullion_lots', 'customers', 'doc_counters', 'gold_rates', 'users',
];

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export async function seed(knex) {
  await knex.raw('SET FOREIGN_KEY_CHECKS = 0');
  for (const t of TABLES) await knex(t).truncate();
  await knex.raw('SET FOREIGN_KEY_CHECKS = 1');

  const rand = rng(20261211);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const today = todayIST();
  const settings = { gstRate: Number(process.env.GST_RATE || 3), shopState: process.env.SHOP_STATE || 'Maharashtra' };
  const hash = await bcrypt.hash('Demo@1234', 10);

  const [uid] = await knex('users').insert({ name: 'Ramesh Soni', email: 'demo@swarnatrack.in', password_hash: hash, shop_name: 'Shree Swarna Jewellers' });
  const [uid2] = await knex('users').insert({ name: 'Meena Iyer', email: 'other@swarnatrack.in', password_hash: hash, shop_name: 'Lakshmi Gold House' });

  // ---------- daily gold rates: 210 days random walk ending near ₹13,250/g (24K) ----------
  const days = 210;
  let r24 = 11800;
  const series = [];
  for (let i = days; i >= 0; i--) {
    r24 = r24 * (1 + (rand() - 0.46) * 0.012);
    series.push({ date: addDays(today, -i), r24: Math.round(r24) });
  }
  const scale = 13250 / series.at(-1).r24;
  for (const s of series) {
    const base = Math.round(s.r24 * scale);
    const rates = [
      { purity: '24K', rate_per_gram: base },
      { purity: '22K', rate_per_gram: Math.round(base * 0.9167) },
      { purity: '18K', rate_per_gram: Math.round(base * 0.7525) },
      { purity: '14K', rate_per_gram: Math.round(base * 0.5875) },
    ];
    await saveRates(knex, uid, { rate_date: s.date, rates });
    if (s.date >= addDays(today, -30)) await saveRates(knex, uid2, { rate_date: s.date, rates: rates.map((r) => ({ ...r, rate_per_gram: r.rate_per_gram + 15 })) });
  }

  // ---------- customers ----------
  const cdata = [
    { name: 'Priya Deshmukh', phone: '9820012345', address: 'Flat 4B, Shivaji Park, Dadar, Mumbai', state: 'Maharashtra', pan: 'AKCPD1234E', aadhaar: '4321' },
    { name: 'Anil Mehta', phone: '9833098765', address: '22 Napean Sea Road, Mumbai', state: 'Maharashtra', pan: 'AEMPM5521K', aadhaar: '8812' },
    { name: 'Sunita Patil', phone: '9890123456', address: 'Kothrud, Pune', state: 'Maharashtra', aadhaar: '5567' },
    { name: 'Rahul Shah', phone: '9925012345', address: 'C.G. Road, Ahmedabad', state: 'Gujarat', pan: 'BQRPS7788L' },
    { name: 'Kavita Reddy', phone: '9845011122', address: 'Jayanagar, Bengaluru', state: 'Karnataka', pan: 'CJXPR4410M', aadhaar: '1290' },
    { name: 'Vikram Joshi', phone: '9769054321', address: 'Thane West, Thane', state: 'Maharashtra' },
    { name: 'Fatima Shaikh', phone: '9867011223', address: 'Mohammed Ali Road, Mumbai', state: 'Maharashtra', aadhaar: '7745' },
    { name: 'Deepak Agarwal', phone: '9811022334', address: 'Karol Bagh, New Delhi', state: 'Delhi', pan: 'ADGPA9090Q' },
    { name: 'Neha Kulkarni', phone: '9822033445', address: 'Nashik Road, Nashik', state: 'Maharashtra', pan: 'DKLPK3344R' },
    { name: 'Gopal Jewellers (Retailer)', phone: '9819044556', address: 'Main Bazaar, Kolhapur', state: 'Maharashtra', gstin: '27AAGFG1234H1Z2', pan: 'AAGFG1234H', customer_type: 'retailer' },
    { name: 'Surat Gems & Jewels', phone: '9898055667', address: 'Ring Road, Surat', state: 'Gujarat', gstin: '24AAKCS5678J1Z9', pan: 'AAKCS5678J', customer_type: 'retailer' },
    { name: 'Lata Naik', phone: '9757066778', address: 'Panaji, Goa', state: 'Goa', aadhaar: '3301' },
  ];
  const customers = [];
  for (const c of cdata) customers.push(await createCustomer(knex, uid, { customer_type: 'retail', gstin: null, pan: null, aadhaar: null, ...c }));
  const otherCust = await createCustomer(knex, uid2, { name: 'Arjun Nair', phone: '9447012345', address: 'MG Road, Kochi', state: 'Kerala', customer_type: 'retail', gstin: null, pan: null, aadhaar: '6612' });

  // ---------- bullion lots + supplier payments ----------
  const lotDefs = [
    { lot_no: 'BL-2606-01', supplier_name: 'Zaveri Bullion Traders', purity: '24K', total_wt: 500, cost_per_gram: 11650, purchase_date: addDays(today, -180), due_date: addDays(today, -150) },
    { lot_no: 'BL-2608-02', supplier_name: 'Rajkot Gold Refiners', purity: '24K', total_wt: 250, cost_per_gram: 12300, purchase_date: addDays(today, -120), due_date: addDays(today, -90) },
    { lot_no: 'BL-2610-03', supplier_name: 'Zaveri Bullion Traders', purity: '22K', total_wt: 300, cost_per_gram: 11800, purchase_date: addDays(today, -60), due_date: addDays(today, -30) },
    { lot_no: 'BL-2612-04', supplier_name: 'Kalbadevi Metals LLP', purity: '24K', total_wt: 200, cost_per_gram: 13100, purchase_date: addDays(today, -8), due_date: addDays(today, 22) },
  ];
  const lots = [];
  for (const l of lotDefs) lots.push(await createLot(knex, uid, { ...l, notes: null }));
  await addSupplierPayment(knex, uid, lots[0].id, { amount: lots[0].total_cost, paid_on: addDays(today, -170), mode: 'bank', reference: 'RTGS 556120' });
  await addSupplierPayment(knex, uid, lots[1].id, { amount: round2(lots[1].total_cost * 0.5), paid_on: addDays(today, -115), mode: 'bank', reference: 'RTGS 601233' });
  await addSupplierPayment(knex, uid, lots[1].id, { amount: round2(lots[1].total_cost * 0.25), paid_on: addDays(today, -80), mode: 'cheque', reference: 'CHQ 001245' });
  await addSupplierPayment(knex, uid, lots[2].id, { amount: 1000000, paid_on: addDays(today, -55), mode: 'bank', reference: 'NEFT 778812' });
  await createLot(knex, uid2, { lot_no: 'LG-01', supplier_name: 'Kochi Bullion Co', purity: '24K', total_wt: 100, cost_per_gram: 13000, purchase_date: addDays(today, -10), due_date: null, notes: null });

  // ---------- ornament inventory ----------
  const names = {
    Ring: ['Ladies Ring Floral', 'Gents Ring Plain', 'Solitaire-style Ring', 'Band Ring'],
    Chain: ['Rope Chain', 'Box Chain', 'Figaro Chain', 'Singapore Chain'],
    Necklace: ['Temple Necklace', 'Rani Haar', 'Choker Necklace', 'Lakshmi Haar'],
    Bangle: ['Plain Bangle Pair', 'Kada Antique', 'Machine-cut Bangle'],
    Bracelet: ['Ladies Bracelet', 'Gents Bracelet'],
    Earring: ['Jhumka', 'Stud Earring', 'Chandbali', 'Hoop Earring'],
    Pendant: ['Om Pendant', 'Heart Pendant', 'Ganesh Pendant'],
    Mangalsutra: ['Mangalsutra Short', 'Mangalsutra Long'],
    Coin: ['Lakshmi Coin 10g', 'Coin 5g'],
  };
  const wtRange = { Ring: [3, 8], Chain: [8, 30], Necklace: [20, 60], Bangle: [15, 40], Bracelet: [8, 20], Earring: [3, 12], Pendant: [2, 8], Mangalsutra: [10, 30], Coin: [5, 10] };
  const usedHuid = new Set();
  const huid = () => {
    const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let h;
    do h = Array.from({ length: 6 }, () => A[Math.floor(rand() * A.length)]).join('');
    while (usedHuid.has(h));
    usedHuid.add(h);
    return h;
  };
  const orns = [];
  let tagN = 1001;
  for (let i = 0; i < 64; i++) {
    const category = pick(CATEGORIES.filter((c) => c !== 'Other'));
    const purity = category === 'Coin' ? '24K' : rand() < 0.7 ? '22K' : rand() < 0.7 ? '18K' : '14K';
    const [lo, hi] = wtRange[category];
    const gross = Math.round((lo + rand() * (hi - lo)) * 1000) / 1000;
    const hasStone = ['Ring', 'Earring', 'Pendant', 'Necklace'].includes(category) && rand() < 0.45;
    const stone = hasStone ? Math.round(gross * (0.03 + rand() * 0.08) * 1000) / 1000 : 0;
    const mt = category === 'Coin' ? 'fixed' : pick(['per_gram', 'per_gram', 'percent', 'fixed']);
    const making_value = mt === 'per_gram' ? pick([350, 400, 450, 550, 650]) : mt === 'percent' ? pick([8, 10, 12, 14]) : category === 'Coin' ? 500 : pick([1500, 2500, 3500]);
    orns.push(
      await createOrnament(knex, uid, {
        tag_no: `SJ${tagN++}`,
        huid: huid(),
        name: pick(names[category]),
        category,
        purity,
        gross_wt: gross,
        stone_wt: stone,
        net_wt: Math.round((gross - stone) * 1000) / 1000,
        making_type: mt,
        making_value,
        stone_value: hasStone ? pick([1800, 3500, 6200, 9500]) : 0,
      }, { source: rand() < 0.2 ? 'opening' : 'purchase' })
    );
  }
  await createOrnament(knex, uid2, { tag_no: 'LG001', huid: 'KX7Q2M', name: 'Kerala Palakka Mala', category: 'Necklace', purity: '22K', gross_wt: 32.5, stone_wt: 1.2, net_wt: 31.3, making_type: 'percent', making_value: 12, stone_value: 4500 });

  const take = (pred) => {
    const i = orns.findIndex((o) => !o._used && pred(o));
    if (i < 0) return null;
    orns[i]._used = true;
    return orns[i];
  };

  // ---------- karigars & job work ----------
  const k1 = await createKarigar(knex, uid, { name: 'Bapu Karigar (Bengali Kaam)', phone: '9930011223', address: 'Kalbadevi, Mumbai', gstin: null, speciality: 'Necklaces, temple work' });
  const k2 = await createKarigar(knex, uid, { name: 'Salim Bhai Chain Works', phone: '9930022334', address: 'Bhuleshwar, Mumbai', gstin: '27BSLPS1122K1Z3', speciality: 'Chains & bangles' });
  await createKarigar(knex, uid, { name: 'Ganesh Ring Studio', phone: '9930033445', address: 'Dadar, Mumbai', gstin: null, speciality: 'Rings & pendants' });

  const job1 = await issueJob(knex, uid, { karigar_id: k1.id, lot_id: lots[0].id, job_no: null, purity: '22K', issue_date: addDays(today, -150), due_date: addDays(today, -120), issued_wt: 120, labour_rate: 350, wastage_pct: 2.5, description: '22K temple necklaces' });
  const job2 = await issueJob(knex, uid, { karigar_id: k2.id, lot_id: lots[1].id, job_no: null, purity: '22K', issue_date: addDays(today, -45), due_date: addDays(today, -15), issued_wt: 80, labour_rate: 280, wastage_pct: 1.5, description: 'Rope chains' });
  await issueJob(knex, uid, { karigar_id: k1.id, lot_id: lots[3].id, job_no: null, purity: '22K', issue_date: addDays(today, -5), due_date: addDays(today, 20), issued_wt: 45, labour_rate: 400, wastage_pct: 2, description: 'Jhumka set' });
  // jobs are issued as 24K fine gold; finished pieces come back at the job's purity (22K)
  const receive = async (job, date, data) => receiveAgainstJob(knex, uid, job.id, { received_date: date, stone_wt: 0, stone_value: 0, name: null, ...data });
  await receive(job1, addDays(today, -125), { tag_no: `SJ${tagN++}`, huid: huid(), name: 'Temple Necklace (K)', category: 'Necklace', gross_wt: 42.15, making_type: 'per_gram', making_value: 600 });
  await receive(job1, addDays(today, -122), { tag_no: `SJ${tagN++}`, huid: huid(), name: 'Temple Necklace (K)', category: 'Necklace', gross_wt: 38.6, making_type: 'per_gram', making_value: 600 });
  await receive(job1, addDays(today, -118), { tag_no: `SJ${tagN++}`, huid: huid(), name: 'Lakshmi Haar (K)', category: 'Necklace', gross_wt: 33.25, making_type: 'percent', making_value: 14 });
  await receive(job2, addDays(today, -20), { tag_no: `SJ${tagN++}`, huid: huid(), name: 'Rope Chain (K)', category: 'Chain', gross_wt: 24.4, making_type: 'per_gram', making_value: 380 });
  await receive(job2, addDays(today, -18), { tag_no: `SJ${tagN++}`, huid: huid(), name: 'Rope Chain (K)', category: 'Chain', gross_wt: 21.75, making_type: 'per_gram', making_value: 380 });

  // ---------- sales over the last 6 months ----------
  const saleDays = [-170, -160, -151, -140, -131, -122, -110, -101, -95, -84, -76, -69, -58, -50, -41, -35, -27, -20, -14, -9, -6, -3, -1, 0, 0];
  let n = 0;
  for (const d of saleDays) {
    n++;
    const date = addDays(today, d);
    const cust = customers[n % customers.length];
    const items = [];
    const o1 = take(() => true);
    if (o1) items.push({ type: 'ornament', ornament_id: o1.id });
    if (n % 3 === 0) {
      const o2 = take((o) => o.category === 'Earring' || o.category === 'Pendant' || o.category === 'Ring');
      if (o2) items.push({ type: 'ornament', ornament_id: o2.id });
    }
    if (n % 5 === 0) items.push({ type: 'bullion', lot_id: d < -120 ? lots[0].id : lots[1].id, weight: [5, 10, 8.5, 20][n % 4] });
    const old_gold = n % 4 === 0 && o1 && o1.net_wt > 12 ? [{ description: 'Old 22K bangle (exchange)', gross_wt: 4 + (n % 5), touch_pct: 88 + (n % 3) }] : [];
    const mode = n % 3 === 0 ? 'cash' : 'online';
    const sale = await createSale(knex, uid, { customer_id: cust.id, sale_date: date, payment_mode: mode, memo_id: null, items, old_gold, payment: null, notes: null }, settings);
    const r = n % 7;
    if (r !== 0) {
      const first = r === 1 || r === 4 ? round2(sale.net_payable * 0.5) : sale.net_payable;
      await addSalePayment(knex, uid, sale.id, { amount: first, paid_on: date, mode: mode === 'cash' ? 'cash' : pick(['upi', 'card', 'bank']), reference: null });
      if (r === 4 && d < -10) await addSalePayment(knex, uid, sale.id, { amount: round2(sale.net_payable * 0.2), paid_on: addDays(date, 7), mode: 'upi', reference: null });
    }
  }

  // ---------- approval memos ----------
  const m1 = await createMemo(knex, uid, { customer_id: customers[9].id, issue_date: addDays(today, -20), due_date: addDays(today, -6), notes: 'Wedding season selection', ornament_ids: [take(() => true), take(() => true), take(() => true)].map((o) => o.id) });
  await createMemo(knex, uid, { customer_id: customers[10].id, issue_date: addDays(today, -4), due_date: addDays(today, 10), notes: null, ornament_ids: [take((o) => o.purity === '22K'), take((o) => o.purity === '22K')].map((o) => o.id) });
  const m3pieces = [take(() => true), take(() => true), take(() => true)];
  const m3 = await createMemo(knex, uid, { customer_id: customers[0].id, issue_date: addDays(today, -12), due_date: addDays(today, -2), notes: 'Home approval', ornament_ids: m3pieces.map((o) => o.id) });
  const m3items = await knex('memo_items').where({ memo_id: m3.id }).orderBy('id');
  await returnMemoItems(knex, uid, m3.id, { memo_item_ids: [m3items[0].id], returned_on: addDays(today, -8) });
  const conv = await createSale(knex, uid, { customer_id: customers[0].id, sale_date: addDays(today, -7), payment_mode: 'online', memo_id: m3.id, items: [{ type: 'ornament', ornament_id: m3pieces[1].id }, { type: 'ornament', ornament_id: m3pieces[2].id }], old_gold: [], payment: null, notes: 'Converted from approval memo' }, settings);
  await addSalePayment(knex, uid, conv.id, { amount: conv.net_payable, paid_on: addDays(today, -7), mode: 'bank', reference: 'IMPS 88123' });
  const m4 = await createMemo(knex, uid, { customer_id: customers[3].id, issue_date: addDays(today, -40), due_date: addDays(today, -30), notes: null, ornament_ids: [take(() => true).id] });
  const m4items = await knex('memo_items').where({ memo_id: m4.id });
  await returnMemoItems(knex, uid, m4.id, { memo_item_ids: m4items.map((i) => i.id), returned_on: addDays(today, -31) });
  void m1;

  // ---------- girvi loans ----------
  const g1 = await createLoan(knex, uid, { customer_id: customers[2].id, start_date: addDays(today, -95), principal: 150000, interest_rate_pm: 1.5, notes: null, items: [{ description: 'Mangalsutra 22K', purity: '22K', gross_wt: 18.4, net_wt: 17.9 }, { description: 'Pair of bangles', purity: '22K', gross_wt: 12.0, net_wt: 12.0 }] }, { maxLtv: 75 });
  await payLoan(knex, uid, g1.id, { paid_on: addDays(today, -65), amount: 4500, mode: 'cash' });
  await payLoan(knex, uid, g1.id, { paid_on: addDays(today, -35), amount: 24500, mode: 'upi' });
  await createLoan(knex, uid, { customer_id: customers[6].id, start_date: addDays(today, -70), principal: 80000, interest_rate_pm: 2, notes: 'Interest not paid since start', items: [{ description: 'Gold chain', purity: '22K', gross_wt: 11.5, net_wt: 11.5 }] }, { maxLtv: 75 });
  await createLoan(knex, uid, { customer_id: customers[5].id, start_date: addDays(today, -12), principal: 200000, interest_rate_pm: 1.25, notes: null, items: [{ description: 'Necklace with stones', purity: '22K', gross_wt: 28.6, net_wt: 25.9 }] }, { maxLtv: 75 });
  const g4 = await createLoan(knex, uid, { customer_id: customers[11].id, start_date: addDays(today, -150), principal: 50000, interest_rate_pm: 1.5, notes: null, items: [{ description: 'Earrings and ring', purity: '18K', gross_wt: 9.8, net_wt: 9.1 }] }, { maxLtv: 75 });
  await payLoan(knex, uid, g4.id, { paid_on: addDays(today, -120), amount: 2250, mode: 'cash' });
  await releaseLoan(knex, uid, g4.id, { paid_on: addDays(today, -60), mode: 'cash' });
  await createLoan(knex, uid2, { customer_id: otherCust.id, start_date: addDays(today, -10), principal: 60000, interest_rate_pm: 1.5, notes: null, items: [{ description: 'Chain', purity: '22K', gross_wt: 10, net_wt: 10 }] }, { maxLtv: 75 });
}
