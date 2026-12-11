import ExcelJS from 'exceljs';
import { round2, round3 } from '../pricing.js';
import { formatDate } from '../format.js';
import { todayIST } from '../dates.js';
import { ratesAsOf } from './rates.js';
import { withLivePrice } from './ornaments.js';

const MONEY = '[$₹-4009] #,##,##0.00';
const WT = '0.000';

function newBook(title) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'SwarnaTrack';
  wb.created = new Date();
  wb.title = title;
  return wb;
}

function addSheet(wb, name, heading, columns, rows) {
  const ws = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 3 }] });
  ws.mergeCells(1, 1, 1, columns.length);
  ws.getCell(1, 1).value = heading;
  ws.getCell(1, 1).font = { bold: true, size: 14 };
  ws.getRow(3).values = columns.map((c) => c.header);
  ws.getRow(3).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  ws.getRow(3).eachCell((c) => {
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF8A6D1F' } };
  });
  columns.forEach((c, i) => {
    const col = ws.getColumn(i + 1);
    col.width = c.width || 14;
    if (c.fmt) col.numFmt = c.fmt;
  });
  for (const r of rows) ws.addRow(columns.map((c) => (typeof c.value === 'function' ? c.value(r) : r[c.key])));
  return ws;
}

function totalsRow(ws, columns, rows, label = 'TOTAL') {
  const vals = columns.map((c, i) => {
    if (i === 0) return label;
    if (!c.sum) return null;
    const v = rows.reduce((a, r) => a + Number(typeof c.value === 'function' ? c.value(r) : r[c.key] || 0), 0);
    return c.fmt === WT ? round3(v) : round2(v);
  });
  ws.addRow(vals).font = { bold: true };
}

export async function salesRegister(conn, userId, { from, to }, shop) {
  const sales = await conn('sales as s')
    .join('customers as c', 'c.id', 's.customer_id')
    .where('s.user_id', userId)
    .whereBetween('s.sale_date', [from, to])
    .orderBy(['s.sale_date', 's.id'])
    .select('s.*', 'c.name as customer_name', 'c.gstin as customer_gstin', 'c.state as customer_state');
  const items = sales.length
    ? await conn('sale_items').whereIn('sale_id', sales.map((s) => s.id)).andWhere('user_id', userId).orderBy('id')
    : [];
  const wb = newBook('Sales Register');
  const cols = [
    { header: 'Date', value: (r) => formatDate(r.sale_date), width: 12 },
    { header: 'Invoice No', key: 'invoice_no', width: 20 },
    { header: 'Customer', key: 'customer_name', width: 24 },
    { header: 'GSTIN', key: 'customer_gstin', width: 17 },
    { header: 'Place of supply', key: 'customer_state', width: 16 },
    { header: 'Mode', key: 'payment_mode', width: 9 },
    { header: 'Taxable', key: 'taxable_value', fmt: MONEY, sum: true },
    { header: 'CGST', key: 'cgst', fmt: MONEY, sum: true },
    { header: 'SGST', key: 'sgst', fmt: MONEY, sum: true },
    { header: 'IGST', key: 'igst', fmt: MONEY, sum: true },
    { header: 'Invoice total', key: 'invoice_total', fmt: MONEY, sum: true },
    { header: 'Old gold', key: 'old_gold_value', fmt: MONEY, sum: true },
    { header: 'Round off', key: 'round_off', fmt: '0.00', sum: true },
    { header: 'Net payable', key: 'net_payable', fmt: MONEY, sum: true },
    { header: 'Received', key: 'paid_amount', fmt: MONEY, sum: true },
    { header: 'Balance', value: (r) => round2(r.net_payable - r.paid_amount), fmt: MONEY, sum: true },
    { header: 'Status', key: 'payment_status', width: 10 },
  ];
  const ws = addSheet(wb, 'Sales', `${shop.name} — Sales Register ${formatDate(from)} to ${formatDate(to)}`, cols, sales);
  totalsRow(ws, cols, sales);

  const byId = new Map(sales.map((s) => [s.id, s]));
  const icols = [
    { header: 'Invoice No', value: (r) => byId.get(r.sale_id)?.invoice_no, width: 20 },
    { header: 'Description', key: 'description', width: 32 },
    { header: 'HSN', key: 'hsn', width: 8 },
    { header: 'HUID', key: 'huid', width: 9 },
    { header: 'Purity', key: 'purity', width: 8 },
    { header: 'Gross wt (g)', key: 'gross_wt', fmt: WT, sum: true },
    { header: 'Net wt (g)', key: 'net_wt', fmt: WT, sum: true },
    { header: 'Rate/g', key: 'rate', fmt: MONEY },
    { header: 'Gold value', key: 'gold_value', fmt: MONEY, sum: true },
    { header: 'Making', key: 'making_charge', fmt: MONEY, sum: true },
    { header: 'Stones', key: 'stone_value', fmt: MONEY, sum: true },
    { header: 'Line total', key: 'line_total', fmt: MONEY, sum: true },
  ];
  const ws2 = addSheet(wb, 'Line items', 'Sale line items', icols, items);
  totalsRow(ws2, icols, items);
  return wb.xlsx.writeBuffer();
}

export async function stockRegister(conn, userId, { from, to }, shop) {
  const rates = await ratesAsOf(conn, userId, to > todayIST() ? todayIST() : to);
  const orns = (
    await conn('ornaments').where({ user_id: userId }).whereIn('status', ['in_stock', 'on_memo']).orderBy(['purity', 'category', 'tag_no'])
  ).map((o) => withLivePrice(o, rates));
  const wb = newBook('Stock Register');
  const cols = [
    { header: 'Tag No', key: 'tag_no', width: 12 },
    { header: 'HUID', key: 'huid', width: 9 },
    { header: 'Item', value: (r) => r.name || r.category, width: 24 },
    { header: 'Category', key: 'category' },
    { header: 'Purity', key: 'purity', width: 8 },
    { header: 'Gross wt (g)', key: 'gross_wt', fmt: WT, sum: true },
    { header: 'Stone wt (g)', key: 'stone_wt', fmt: WT, sum: true },
    { header: 'Net wt (g)', key: 'net_wt', fmt: WT, sum: true },
    { header: 'Status', key: 'status', width: 10 },
    { header: 'Source', key: 'source', width: 10 },
    { header: 'Rate/g', key: 'live_rate', fmt: MONEY },
    { header: 'Live value', key: 'live_price', fmt: MONEY, sum: true },
  ];
  const ws = addSheet(wb, 'Ornaments', `${shop.name} — Stock Register as on ${formatDate(to)}`, cols, orns);
  totalsRow(ws, cols, orns);

  const lots = await conn('bullion_lots').where({ user_id: userId }).orderBy('purchase_date');
  const lcols = [
    { header: 'Lot No', key: 'lot_no', width: 12 },
    { header: 'Supplier', key: 'supplier_name', width: 24 },
    { header: 'Purchase date', value: (r) => formatDate(r.purchase_date), width: 13 },
    { header: 'Purity', key: 'purity', width: 8 },
    { header: 'Total wt (g)', key: 'total_wt', fmt: WT, sum: true },
    { header: 'Remaining wt (g)', key: 'remaining_wt', fmt: WT, sum: true, width: 16 },
    { header: 'Cost/g', key: 'cost_per_gram', fmt: MONEY },
    { header: 'Total cost', key: 'total_cost', fmt: MONEY, sum: true },
    { header: 'Paid', key: 'paid_amount', fmt: MONEY, sum: true },
    { header: 'Payment', key: 'payment_status', width: 10 },
  ];
  const ws2 = addSheet(wb, 'Bullion', 'Bullion lots', lcols, lots);
  totalsRow(ws2, lcols, lots);

  // Movements in the period
  const moves = await conn('sale_items as si')
    .join('sales as s', 's.id', 'si.sale_id')
    .where('si.user_id', userId)
    .whereBetween('s.sale_date', [from, to])
    .orderBy('s.sale_date')
    .select('s.sale_date', 's.invoice_no', 'si.description', 'si.purity', 'si.net_wt');
  const mcols = [
    { header: 'Date', value: (r) => formatDate(r.sale_date), width: 12 },
    { header: 'Invoice No', key: 'invoice_no', width: 20 },
    { header: 'Description', key: 'description', width: 34 },
    { header: 'Purity', key: 'purity', width: 8 },
    { header: 'Net wt out (g)', key: 'net_wt', fmt: WT, sum: true, width: 15 },
  ];
  const ws3 = addSheet(wb, 'Outward', `Stock sold ${formatDate(from)} to ${formatDate(to)}`, mcols, moves);
  totalsRow(ws3, mcols, moves);
  return wb.xlsx.writeBuffer();
}

export async function karigarLedgerReport(conn, userId, { from, to }, shop) {
  const jobs = await conn('karigar_jobs as j')
    .join('karigars as k', 'k.id', 'j.karigar_id')
    .where('j.user_id', userId)
    .whereBetween('j.issue_date', [from, to])
    .orderBy(['k.name', 'j.issue_date'])
    .select('j.*', 'k.name as karigar_name');
  const receipts = jobs.length
    ? await conn('karigar_receipts as r')
        .join('ornaments as o', 'o.id', 'r.ornament_id')
        .whereIn('r.job_id', jobs.map((j) => j.id))
        .andWhere('r.user_id', userId)
        .select('r.*', 'o.tag_no', 'o.category')
    : [];
  const rows = jobs.map((j) => {
    const rs = receipts.filter((r) => r.job_id === j.id);
    const fine_received = round3(rs.reduce((a, r) => a + r.fine_wt, 0));
    const wastage = round3(rs.reduce((a, r) => a + r.wastage_fine, 0));
    const labour = round2(rs.reduce((a, r) => a + r.labour_amount, 0));
    return {
      ...j,
      pieces: rs.length,
      fine_received,
      wastage,
      balance: round3(j.fine_issued - fine_received - wastage),
      labour,
      labour_gst: round2(labour * 0.05),
    };
  });
  const wb = newBook('Karigar Ledger');
  const cols = [
    { header: 'Karigar', key: 'karigar_name', width: 22 },
    { header: 'Job No', key: 'job_no', width: 16 },
    { header: 'Issued on', value: (r) => formatDate(r.issue_date), width: 12 },
    { header: 'Purity', key: 'purity', width: 8 },
    { header: 'Issued wt (g)', key: 'issued_wt', fmt: WT, sum: true },
    { header: 'Fine issued (g)', key: 'fine_issued', fmt: WT, sum: true },
    { header: 'Pieces recd', key: 'pieces', sum: true },
    { header: 'Fine recd (g)', key: 'fine_received', fmt: WT, sum: true },
    { header: 'Wastage (g)', key: 'wastage', fmt: WT, sum: true },
    { header: 'Balance owed (g)', key: 'balance', fmt: WT, sum: true, width: 16 },
    { header: 'Labour', key: 'labour', fmt: MONEY, sum: true },
    { header: 'GST 5%', key: 'labour_gst', fmt: MONEY, sum: true },
    { header: 'Status', key: 'status', width: 9 },
  ];
  const ws = addSheet(wb, 'Karigar ledger', `${shop.name} — Karigar Ledger ${formatDate(from)} to ${formatDate(to)}`, cols, rows);
  totalsRow(ws, cols, rows);
  const rcols = [
    { header: 'Job No', value: (r) => jobs.find((j) => j.id === r.job_id)?.job_no, width: 16 },
    { header: 'Received', value: (r) => formatDate(r.received_date), width: 12 },
    { header: 'Tag No', key: 'tag_no' },
    { header: 'Category', key: 'category' },
    { header: 'Net wt (g)', key: 'net_wt', fmt: WT, sum: true },
    { header: 'Fine (g)', key: 'fine_wt', fmt: WT, sum: true },
    { header: 'Wastage (g)', key: 'wastage_fine', fmt: WT, sum: true },
    { header: 'Labour', key: 'labour_amount', fmt: MONEY, sum: true },
  ];
  const ws2 = addSheet(wb, 'Receipts', 'Ornaments received', rcols, receipts);
  totalsRow(ws2, rcols, receipts);
  return wb.xlsx.writeBuffer();
}
