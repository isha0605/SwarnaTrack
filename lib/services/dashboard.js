import { round2, round3, purityFactor } from '../pricing.js';
import { todayIST, addMonths } from '../dates.js';
import { PURITIES } from '../constants.js';
import { formatDate } from '../format.js';
import { ratesAsOf } from './rates.js';
import { listLoans } from './girvi.js';
import { listJobs } from './karigar.js';

export async function dashboard(conn, userId, today = todayIST()) {
  const rates = await ratesAsOf(conn, userId, today);

  // Stock owned = ornaments in stock or out on memo + bullion remaining
  const ornByPurity = await conn('ornaments')
    .where({ user_id: userId })
    .whereIn('status', ['in_stock', 'on_memo'])
    .groupBy('purity')
    .select('purity')
    .sum({ net_wt: 'net_wt' })
    .count({ pieces: '*' });
  const lotByPurity = await conn('bullion_lots')
    .where({ user_id: userId })
    .groupBy('purity')
    .select('purity')
    .sum({ wt: 'remaining_wt' });

  const stockByPurity = PURITIES.map((p) => {
    const o = ornByPurity.find((r) => r.purity === p);
    const l = lotByPurity.find((r) => r.purity === p);
    const ornament_wt = round3(o?.net_wt || 0);
    const bullion_wt = round3(l?.wt || 0);
    const total = round3(ornament_wt + bullion_wt);
    return {
      purity: p,
      ornament_wt,
      bullion_wt,
      total_wt: total,
      fine_wt: round3(total * purityFactor(p)),
      pieces: Number(o?.pieces || 0),
      rate: rates[p] || null,
      value: round2(total * (rates[p] || 0)),
    };
  });
  const stockValue = round2(stockByPurity.reduce((a, r) => a + r.value, 0));

  const todaySales = await conn('sales')
    .where({ user_id: userId, sale_date: today })
    .count({ n: '*' })
    .sum({ amount: 'net_payable' })
    .first();

  const recv = await conn('sales')
    .where({ user_id: userId })
    .whereIn('payment_status', ['unpaid', 'partial'])
    .select(conn.raw('COALESCE(SUM(net_payable - paid_amount),0) AS due'), conn.raw('COUNT(*) AS n'))
    .first();
  const pay = await conn('bullion_lots')
    .where({ user_id: userId })
    .whereIn('payment_status', ['unpaid', 'partial'])
    .select(conn.raw('COALESCE(SUM(total_cost - paid_amount),0) AS due'), conn.raw('COUNT(*) AS n'))
    .first();

  const openJobs = await listJobs(conn, userId, { status: 'open' });
  const karigarFine = round3(openJobs.reduce((a, j) => a + j.balance, 0));

  const loans = await listLoans(conn, userId, { status: 'active' }, today);
  const girvi = {
    count: loans.length,
    principal: round2(loans.reduce((a, l) => a + l.principal_outstanding, 0)),
    interest: round2(loans.reduce((a, l) => a + l.interest_outstanding, 0)),
  };

  const memoStock = await conn('ornaments')
    .where({ user_id: userId, status: 'on_memo' })
    .count({ n: '*' })
    .sum({ wt: 'net_wt' })
    .first();

  // 6-month sales chart (including the current month)
  const startMonth = addMonths(today, -5);
  const monthly = await conn('sales')
    .where('user_id', userId)
    .andWhere('sale_date', '>=', `${startMonth}-01`)
    .andWhere('sale_date', '<=', today)
    .groupByRaw("DATE_FORMAT(sale_date, '%Y-%m')")
    .select(conn.raw("DATE_FORMAT(sale_date, '%Y-%m') AS month"))
    .sum({ amount: 'net_payable' })
    .sum({ taxable: 'taxable_value' })
    .count({ invoices: '*' });
  const chart = [];
  for (let i = -5; i <= 0; i++) {
    const m = addMonths(today, i);
    const r = monthly.find((x) => x.month === m);
    const [y, mm] = m.split('-').map(Number);
    chart.push({
      month: m,
      label: new Date(Date.UTC(y, mm - 1, 1)).toLocaleString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' }),
      amount: round2(r?.amount || 0),
      invoices: Number(r?.invoices || 0),
    });
  }

  const overdueMemos = await conn('memos as m')
    .join('customers as c', 'c.id', 'm.customer_id')
    .where({ 'm.user_id': userId, 'm.status': 'active' })
    .andWhere('m.due_date', '<', today)
    .select('m.id', 'm.memo_no', 'm.due_date', 'c.name as customer_name');
  const overdueLoans = loans.filter((l) => l.interest_overdue);

  const alerts = [
    ...overdueMemos.map((m) => ({ type: 'memo', severity: 'warning', id: m.id, text: `Memo ${m.memo_no} for ${m.customer_name} was due on ${formatDate(m.due_date)}` })),
    ...overdueLoans.map((l) => ({ type: 'girvi', severity: 'danger', id: l.id, text: `Girvi ${l.loan_no} (${l.customer_name}): interest unpaid for ${l.days_since_interest_paid} days` })),
  ];
  if (!rates['22K'] || !rates._dates?.['22K'] || rates._dates['22K'] < today) {
    alerts.unshift({ type: 'rate', severity: 'info', text: "Today's gold rates have not been entered yet" });
  }

  return {
    today,
    rates,
    rate_dates: rates._dates,
    stock: { value: stockValue, byPurity: stockByPurity },
    todaySales: { count: Number(todaySales?.n || 0), amount: round2(todaySales?.amount || 0) },
    receivables: { amount: round2(recv?.due || 0), count: Number(recv?.n || 0) },
    payables: { amount: round2(pay?.due || 0), count: Number(pay?.n || 0) },
    karigar: { fine_wt: karigarFine, open_jobs: openJobs.length },
    girvi,
    memo: { pieces: Number(memoStock?.n || 0), net_wt: round3(memoStock?.wt || 0) },
    chart,
    alerts,
  };
}
