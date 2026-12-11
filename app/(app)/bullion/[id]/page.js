'use client';
import { use, useState } from 'react';
import Link from 'next/link';
import { Boxes, IndianRupee, ArrowLeft } from 'lucide-react';
import { useApi } from '@/lib/client';
import { formatINR, formatWt, formatDate } from '@/lib/format';
import { PageHeader, Loading, ErrorAlert, StatusBadge, StatCard, ProgressBar } from '@/components/ui';
import PaymentModal from '@/components/PaymentModal';

export default function LotPage({ params }) {
  const { id } = use(params);
  const { data: l, error, loading, reload } = useApi(`/api/bullion/${id}`);
  const [paying, setPaying] = useState(false);
  if (loading && !l) return <Loading />;
  if (error) return <ErrorAlert error={error} />;
  const sold = l.sales.reduce((a, s) => a + s.net_wt, 0);
  const issued = l.issues.reduce((a, s) => a + s.issued_wt, 0);
  return (
    <>
      <PageHeader title={`Lot ${l.lot_no}`} subtitle={`${l.supplier_name} · ${l.purity} · bought ${formatDate(l.purchase_date)}`} icon={Boxes}>
        <StatusBadge status={l.payment_status} />
        <Link href="/bullion" className="btn btn-light btn-sm"><ArrowLeft size={16} /> Lots</Link>
        {l.payment_status !== 'paid' && <button className="btn btn-primary btn-sm" onClick={() => setPaying(true)}><IndianRupee size={14} /> Record payment</button>}
      </PageHeader>
      <div className="row g-3 mb-3">
        <div className="col-md-3"><StatCard label="Total weight" value={formatWt(l.total_wt)} /></div>
        <div className="col-md-3"><StatCard label="Remaining" value={formatWt(l.remaining_wt)} tone="green" sub={`sold ${formatWt(sold)} · issued ${formatWt(issued)}`} /></div>
        <div className="col-md-3"><StatCard label="Total cost" value={formatINR(l.total_cost)} sub={`${formatINR(l.cost_per_gram)} / g`} /></div>
        <div className="col-md-3"><StatCard label="Balance due" value={formatINR(l.balance_due)} tone="red" sub={l.due_date ? `due ${formatDate(l.due_date)}` : ''} /></div>
      </div>
      <div className="row g-3">
        <div className="col-lg-6"><div className="card h-100"><div className="card-header">Supplier payments</div>
          <div className="card-body pb-0"><ProgressBar value={l.paid_amount} max={l.total_cost} /></div>
          <table className="table table-sm"><thead><tr><th>Date</th><th>Mode</th><th>Ref</th><th className="text-end">Amount</th></tr></thead>
            <tbody>{l.payments.length === 0 && <tr><td colSpan={4} className="text-muted small">No payments yet</td></tr>}
              {l.payments.map((p) => <tr key={p.id}><td>{formatDate(p.paid_on)}</td><td>{p.mode}</td><td className="small">{p.reference}</td><td className="text-end num">{formatINR(p.amount)}</td></tr>)}</tbody></table>
        </div></div>
        <div className="col-lg-6 d-grid gap-3">
          <div className="card"><div className="card-header">Sold from this lot</div>
            <table className="table table-sm"><thead><tr><th>Invoice</th><th>Date</th><th className="text-end">Weight</th><th className="text-end">Rate</th></tr></thead>
              <tbody>{l.sales.length === 0 && <tr><td colSpan={4} className="text-muted small">None</td></tr>}
                {l.sales.map((s, i) => <tr key={i}><td><Link href={`/sales/${s.sale_id}`}>{s.invoice_no}</Link></td><td>{formatDate(s.sale_date)}</td><td className="text-end num">{formatWt(s.net_wt)}</td><td className="text-end num">{formatINR(s.rate)}</td></tr>)}</tbody></table>
          </div>
          <div className="card"><div className="card-header">Issued to karigars</div>
            <table className="table table-sm"><thead><tr><th>Job</th><th>Karigar</th><th>Date</th><th className="text-end">Weight</th></tr></thead>
              <tbody>{l.issues.length === 0 && <tr><td colSpan={4} className="text-muted small">None</td></tr>}
                {l.issues.map((j) => <tr key={j.id}><td><Link href={`/karigars/jobs/${j.id}`}>{j.job_no}</Link></td><td>{j.karigar_name}</td><td>{formatDate(j.issue_date)}</td><td className="text-end num">{formatWt(j.issued_wt)}</td></tr>)}</tbody></table>
          </div>
        </div>
      </div>
      {paying && <PaymentModal show title={`Pay supplier — lot ${l.lot_no}`} url={`/api/bullion/${l.id}/payments`} total={l.total_cost} paid={l.paid_amount} minDate={l.purchase_date} modes={['bank', 'cash', 'upi', 'cheque', 'metal']} onClose={() => setPaying(false)} onSaved={() => { setPaying(false); reload(); }} />}
    </>
  );
}
