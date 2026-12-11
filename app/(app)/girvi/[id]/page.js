'use client';
import { use, useState } from 'react';
import Link from 'next/link';
import { Landmark, IndianRupee, Unlock, ArrowLeft } from 'lucide-react';
import { api, useApi, todayLocal } from '@/lib/client';
import { formatINR, formatWt, formatDate } from '@/lib/format';
import { PageHeader, Loading, ErrorAlert, StatusBadge, StatCard, Modal, Field } from '@/components/ui';

export default function LoanPage({ params }) {
  const { id } = use(params);
  const { data: l, error, loading, reload } = useApi(`/api/girvi/${id}`);
  const [pay, setPay] = useState(null);
  const [err, setErr] = useState(null);
  if (loading && !l) return <Loading />;
  if (error) return <ErrorAlert error={error} />;
  const p = l.position;

  async function submitPay(e) {
    e.preventDefault();
    setErr(null);
    try {
      await api(`/api/girvi/${id}/payments`, { method: 'POST', body: { ...pay, amount: Number(pay.amount) } });
      setPay(null); reload();
    } catch (e2) { setErr(e2.message); }
  }
  async function release() {
    if (!confirm(`Settle ${formatINR(p.totalOutstanding)} (interest + principal) and release the ornaments?`)) return;
    try { await api(`/api/girvi/${id}/release`, { method: 'POST', body: { paid_on: todayLocal(), mode: 'cash' } }); reload(); } catch (e2) { setErr(e2.message); }
  }

  return (
    <>
      <PageHeader title={`Girvi ${l.loan_no}`} subtitle={`${l.customer_name} · from ${formatDate(l.start_date)} · ${l.interest_rate_pm}% per month`} icon={Landmark}>
        <StatusBadge status={l.status} />{p.interestOverdue && <StatusBadge status="overdue" label="Interest overdue" />}
        <Link href="/girvi" className="btn btn-light btn-sm"><ArrowLeft size={16} /> Loans</Link>
        {l.status === 'active' && <>
          <button className="btn btn-outline-primary btn-sm" onClick={() => setPay({ amount: '', paid_on: todayLocal(), mode: 'cash' })}><IndianRupee size={14} /> Payment</button>
          <button className="btn btn-primary btn-sm" onClick={release}><Unlock size={14} /> Settle &amp; release</button>
        </>}
      </PageHeader>
      <ErrorAlert error={err} onClose={() => setErr(null)} />
      <div className="row g-3 mb-3">
        <div className="col-md"><StatCard label="Principal" value={formatINR(l.principal)} sub={`valuation ${formatINR(l.valuation)} · LTV ${l.ltv_pct}%`} /></div>
        <div className="col-md"><StatCard label="Principal outstanding" value={formatINR(p.principalOutstanding)} tone="blue" /></div>
        <div className="col-md"><StatCard label={`Interest accrued (${p.daysElapsed} days)`} value={formatINR(p.interestOutstanding)} tone="red" sub={`interest paid up to ${formatDate(p.interestPaidUpto)}`} /></div>
        <div className="col-md"><StatCard label={l.status === 'released' ? `Released on ${formatDate(l.released_on)}` : 'Total to release today'} value={formatINR(p.totalOutstanding)} tone="green" /></div>
      </div>
      <div className="row g-3">
        <div className="col-lg-6"><div className="card h-100"><div className="card-header">Pledged items</div>
          <table className="table table-sm"><thead><tr><th>Description</th><th>Purity</th><th className="text-end">Gross</th><th className="text-end">Net</th><th className="text-end">Value</th></tr></thead>
            <tbody>{l.items.map((i) => <tr key={i.id}><td>{i.description}</td><td>{i.purity}</td><td className="text-end num">{formatWt(i.gross_wt)}</td><td className="text-end num">{formatWt(i.net_wt)}</td><td className="text-end num">{formatINR(i.value)}</td></tr>)}</tbody></table>
        </div></div>
        <div className="col-lg-6"><div className="card h-100"><div className="card-header">Payments (interest first, then principal)</div>
          <table className="table table-sm"><thead><tr><th>Date</th><th>Mode</th><th className="text-end">Amount</th><th className="text-end">To interest</th><th className="text-end">To principal</th></tr></thead>
            <tbody>{l.payments.length === 0 && <tr><td colSpan={5} className="small text-muted">No payments yet</td></tr>}
              {l.payments.map((x) => <tr key={x.id}><td>{formatDate(x.paid_on)}</td><td>{x.mode}</td><td className="text-end num">{formatINR(x.amount)}</td><td className="text-end num">{formatINR(x.interest_component)}</td><td className="text-end num">{formatINR(x.principal_component)}</td></tr>)}</tbody></table>
        </div></div>
      </div>
      {pay && (
        <Modal show title="Record girvi payment" onClose={() => setPay(null)} footer={<><button className="btn btn-light" onClick={() => setPay(null)}>Cancel</button><button className="btn btn-primary" form="gp">Save</button></>}>
          <div className="small mb-3">Outstanding today: interest <b>{formatINR(p.interestOutstanding)}</b> + principal <b>{formatINR(p.principalOutstanding)}</b></div>
          <form id="gp" className="row g-3" onSubmit={submitPay}>
            <div className="col-12 d-flex gap-2">
              <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setPay({ ...pay, amount: String(p.interestOutstanding) })}>Interest only</button>
              <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setPay({ ...pay, amount: String(p.totalOutstanding) })}>Full settlement</button>
            </div>
            <Field label="Amount (₹)"><input type="number" step="0.01" min="0.01" className="form-control" required value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} /></Field>
            <Field label="Date"><input type="date" className="form-control" value={pay.paid_on} onChange={(e) => setPay({ ...pay, paid_on: e.target.value })} /></Field>
            <Field label="Mode"><select className="form-select" value={pay.mode} onChange={(e) => setPay({ ...pay, mode: e.target.value })}><option>cash</option><option>upi</option><option>bank</option></select></Field>
          </form>
        </Modal>
      )}
    </>
  );
}
