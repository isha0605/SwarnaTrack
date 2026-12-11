'use client';
import Link from 'next/link';
import {
  LayoutDashboard, IndianRupee, Scale, ShoppingCart, HandCoins, Truck, Hammer, Landmark, FileClock,
  AlertTriangle, Info, Plus,
} from 'lucide-react';
import { useApi } from '@/lib/client';
import { formatINR, formatWt, formatDate } from '@/lib/format';
import { PageHeader, StatCard, Loading, ErrorAlert } from '@/components/ui';
import { SalesChart, PurityChart } from '@/components/Charts';

export default function Dashboard() {
  const { data: d, error, loading } = useApi('/api/dashboard');
  if (loading && !d) return <Loading />;
  if (error) return <ErrorAlert error={error} />;

  const totalWt = d.stock.byPurity.reduce((a, r) => a + r.total_wt, 0);
  return (
    <>
      <PageHeader title="Dashboard" subtitle={`As on ${formatDate(d.today)}`} icon={LayoutDashboard}>
        <Link href="/rates" className="btn btn-outline-primary btn-sm">Update rates</Link>
        <Link href="/sales/new" className="btn btn-primary btn-sm"><Plus size={16} /> New sale</Link>
      </PageHeader>

      <div className="card mb-4">
        <div className="card-body d-flex flex-wrap gap-4 align-items-center py-2">
          <span className="small text-muted text-uppercase fw-semibold">Today&apos;s rate / g</span>
          {['24K', '22K', '18K', '14K'].map((p) => (
            <span key={p} className="num">
              <span className="badge text-bg-light me-1">{p}</span>
              {d.rates[p] ? formatINR(d.rates[p]) : '—'}
            </span>
          ))}
        </div>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-sm-6 col-xl-3"><StatCard icon={IndianRupee} label="Stock value @ today's rate" value={formatINR(d.stock.value)} sub={`${formatWt(totalWt)} gold (ornaments + bullion)`} href="/inventory" /></div>
        <div className="col-sm-6 col-xl-3"><StatCard icon={ShoppingCart} tone="green" label="Today's sales" value={formatINR(d.todaySales.amount)} sub={`${d.todaySales.count} invoice(s)`} href="/sales" /></div>
        <div className="col-sm-6 col-xl-3"><StatCard icon={HandCoins} tone="blue" label="Receivables" value={formatINR(d.receivables.amount)} sub={`${d.receivables.count} unpaid / partial invoices`} href="/sales" /></div>
        <div className="col-sm-6 col-xl-3"><StatCard icon={Truck} tone="red" label="Supplier payables" value={formatINR(d.payables.amount)} sub={`${d.payables.count} bullion lot(s)`} href="/bullion" /></div>
        <div className="col-sm-6 col-xl-3"><StatCard icon={Hammer} tone="purple" label="Gold out with karigars" value={formatWt(d.karigar.fine_wt)} sub={`fine · ${d.karigar.open_jobs} open job(s)`} href="/karigars" /></div>
        <div className="col-sm-6 col-xl-3"><StatCard icon={Landmark} tone="gold" label="Girvi principal" value={formatINR(d.girvi.principal)} sub={`${d.girvi.count} active loan(s)`} href="/girvi" /></div>
        <div className="col-sm-6 col-xl-3"><StatCard icon={Landmark} tone="green" label="Girvi interest accrued" value={formatINR(d.girvi.interest)} sub="as of today" href="/girvi" /></div>
        <div className="col-sm-6 col-xl-3"><StatCard icon={FileClock} tone="blue" label="Items on memo" value={`${d.memo.pieces} pcs`} sub={formatWt(d.memo.net_wt)} href="/memos" /></div>
      </div>

      <div className="row g-3">
        <div className="col-xl-8">
          <div className="card h-100">
            <div className="card-header">Sales — last 6 months (net payable)</div>
            <div className="card-body"><SalesChart data={d.chart} /></div>
          </div>
        </div>
        <div className="col-xl-4">
          <div className="card h-100">
            <div className="card-header">Alerts</div>
            <div className="card-body alert-list">
              {d.alerts.length === 0 && <div className="text-muted small">No alerts — all memos and loans are on time.</div>}
              {d.alerts.map((a, i) => (
                <Link key={i} href={a.type === 'memo' ? `/memos/${a.id}` : a.type === 'girvi' ? `/girvi/${a.id}` : '/rates'} className="text-decoration-none">
                  <div className={`alert alert-${a.severity} d-flex gap-2 py-2 small`}>
                    {a.severity === 'info' ? <Info size={16} className="flex-shrink-0 mt-1" /> : <AlertTriangle size={16} className="flex-shrink-0 mt-1" />}
                    <span>{a.text}</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
        <div className="col-xl-5">
          <div className="card h-100">
            <div className="card-header d-flex align-items-center gap-2"><Scale size={16} /> Stock weight by purity</div>
            <div className="card-body"><PurityChart data={d.stock.byPurity} /></div>
          </div>
        </div>
        <div className="col-xl-7">
          <div className="card h-100">
            <div className="card-header">Stock register summary</div>
            <div className="table-responsive">
              <table className="table table-sm">
                <thead><tr><th>Purity</th><th className="text-end">Pieces</th><th className="text-end">Ornaments</th><th className="text-end">Bullion</th><th className="text-end">Fine</th><th className="text-end">Value</th></tr></thead>
                <tbody>
                  {d.stock.byPurity.map((r) => (
                    <tr key={r.purity}>
                      <td><span className="badge text-bg-light">{r.purity}</span></td>
                      <td className="text-end num">{r.pieces}</td>
                      <td className="text-end num">{formatWt(r.ornament_wt)}</td>
                      <td className="text-end num">{formatWt(r.bullion_wt)}</td>
                      <td className="text-end num">{formatWt(r.fine_wt)}</td>
                      <td className="text-end num">{formatINR(r.value)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot><tr className="fw-semibold"><td>Total</td><td /><td /><td /><td /><td className="text-end num">{formatINR(d.stock.value)}</td></tr></tfoot>
              </table>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
