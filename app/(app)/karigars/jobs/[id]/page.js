'use client';
import { use, useState } from 'react';
import Link from 'next/link';
import { Hammer, PackageCheck, Lock, ArrowLeft } from 'lucide-react';
import { api, useApi, todayLocal } from '@/lib/client';
import { CATEGORIES } from '@/lib/constants';
import { receiptFine } from '@/lib/karigar';
import { round3 } from '@/lib/pricing';
import { formatINR, formatWt, formatDate } from '@/lib/format';
import { PageHeader, Loading, ErrorAlert, StatCard, StatusBadge, Field } from '@/components/ui';

export default function JobPage({ params }) {
  const { id } = use(params);
  const { data: j, error, loading, reload } = useApi(`/api/karigar-jobs/${id}`);
  const [f, setF] = useState({ received_date: todayLocal(), tag_no: '', huid: '', name: '', category: 'Necklace', gross_wt: '', stone_wt: '0', making_type: 'per_gram', making_value: '500', stone_value: '0' });
  const [err, setErr] = useState(null);
  const [ok, setOk] = useState(null);
  if (loading && !j) return <Loading />;
  if (error) return <ErrorAlert error={error} />;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const net = round3((Number(f.gross_wt) || 0) - (Number(f.stone_wt) || 0));
  const preview = net > 0 ? receiptFine({ net_wt: net, purity: j.purity, wastage_pct: j.wastage_pct }) : null;

  async function receive(e) {
    e.preventDefault();
    setErr(null); setOk(null);
    try {
      const r = await api(`/api/karigar-jobs/${id}/receipts`, { method: 'POST', body: f });
      setOk(`Received ${f.tag_no} into stock (${formatWt(r.fine_wt)} fine).`);
      setF({ ...f, tag_no: '', huid: '', gross_wt: '', stone_wt: '0' });
      reload();
    } catch (e2) { setErr(e2.message); }
  }
  async function close() {
    if (!confirm('Close this job? No more receipts can be added.')) return;
    await api(`/api/karigar-jobs/${id}/close`, { method: 'POST' });
    reload();
  }

  return (
    <>
      <PageHeader title={`Job ${j.job_no}`} subtitle={`${j.karigar_name} · lot ${j.lot_no} (${j.lot_purity}) · issued ${formatDate(j.issue_date)} · finished purity ${j.purity}`} icon={Hammer}>
        <StatusBadge status={j.status} />
        <Link href={`/karigars/${j.karigar_id}`} className="btn btn-light btn-sm"><ArrowLeft size={16} /> Ledger</Link>
        {j.status === 'open' && <button className="btn btn-outline-secondary btn-sm" onClick={close}><Lock size={14} /> Close job</button>}
      </PageHeader>
      <div className="row g-3 mb-3">
        <div className="col-md"><StatCard label="Issued" value={formatWt(j.issued_wt)} sub={`${formatWt(j.fine_issued)} fine`} /></div>
        <div className="col-md"><StatCard label="Fine received" value={formatWt(j.fine_received)} tone="green" sub={`${j.receipts.length} piece(s)`} /></div>
        <div className="col-md"><StatCard label={`Wastage @ ${j.wastage_pct}%`} value={formatWt(j.wastage_allowed)} tone="blue" /></div>
        <div className="col-md"><StatCard label="Balance owed" value={formatWt(j.balance)} tone="red" /></div>
      </div>
      <div className="row g-3">
        <div className="col-xl-7 d-grid gap-3 align-content-start">
          <div className="card"><div className="card-header">Ornaments received</div>
            <div className="table-responsive"><table className="table table-sm">
              <thead><tr><th>Date</th><th>Tag</th><th>Item</th><th className="text-end">Net wt</th><th className="text-end">Fine</th><th className="text-end">Wastage</th><th className="text-end">Labour</th></tr></thead>
              <tbody>{j.receipts.length === 0 && <tr><td colSpan={7} className="text-muted small">Nothing received yet</td></tr>}
                {j.receipts.map((r) => <tr key={r.id}><td>{formatDate(r.received_date)}</td><td><Link href={`/inventory/${r.ornament_id}`}>{r.tag_no}</Link></td><td>{r.name || r.category}</td><td className="text-end num">{formatWt(r.net_wt)}</td><td className="text-end num">{formatWt(r.fine_wt)}</td><td className="text-end num">{formatWt(r.wastage_fine)}</td><td className="text-end num">{formatINR(r.labour_amount)}</td></tr>)}</tbody>
            </table></div>
          </div>
          <div className="card"><div className="card-header">Labour bill</div>
            <table className="table table-sm mb-0"><tbody>
              <tr><td>Labour ({formatINR(j.labour_rate)}/g on net weight)</td><td className="text-end num">{formatINR(j.bill.labour)}</td></tr>
              <tr><td>GST on job work @ {j.bill.gst_rate}%</td><td className="text-end num">{formatINR(j.bill.gst)}</td></tr>
              <tr className="fw-bold"><td>Total payable to karigar</td><td className="text-end num">{formatINR(j.bill.total)}</td></tr>
            </tbody></table>
          </div>
        </div>
        <div className="col-xl-5">
          {j.status === 'open' && (
            <div className="card"><div className="card-header d-flex align-items-center gap-2"><PackageCheck size={16} /> Receive finished ornament</div>
              <div className="card-body">
                <ErrorAlert error={err} onClose={() => setErr(null)} />
                {ok && <div className="alert alert-success py-2 small">{ok}</div>}
                <form className="row g-2" onSubmit={receive}>
                  <Field label="Date" className="col-6"><input type="date" className="form-control form-control-sm" value={f.received_date} onChange={set('received_date')} /></Field>
                  <Field label="Category" className="col-6"><select className="form-select form-select-sm" value={f.category} onChange={set('category')}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
                  <Field label="Tag no *" className="col-6"><input className="form-control form-control-sm text-uppercase" required value={f.tag_no} onChange={set('tag_no')} /></Field>
                  <Field label="HUID *" className="col-6"><input className="form-control form-control-sm text-uppercase" required maxLength={6} value={f.huid} onChange={set('huid')} /></Field>
                  <Field label="Name" className="col-12"><input className="form-control form-control-sm" value={f.name} onChange={set('name')} /></Field>
                  <Field label="Gross wt (g) *" className="col-6"><input type="number" step="0.001" className="form-control form-control-sm" required value={f.gross_wt} onChange={set('gross_wt')} /></Field>
                  <Field label="Stone wt (g)" className="col-6"><input type="number" step="0.001" className="form-control form-control-sm" value={f.stone_wt} onChange={set('stone_wt')} /></Field>
                  <Field label="Making" className="col-6"><select className="form-select form-select-sm" value={f.making_type} onChange={set('making_type')}><option value="per_gram">₹ per gram</option><option value="percent">% of gold</option><option value="fixed">Fixed ₹</option></select></Field>
                  <Field label="Making value" className="col-6"><input type="number" step="0.01" className="form-control form-control-sm" value={f.making_value} onChange={set('making_value')} /></Field>
                  {preview && <div className="col-12 small bg-light rounded p-2">Net {formatWt(net)} × {j.purity} → <b>{formatWt(preview.fine_wt)} fine</b>, wastage {formatWt(preview.wastage_fine)}, labour {formatINR(net * j.labour_rate)}</div>}
                  <div className="col-12"><button className="btn btn-primary btn-sm">Receive into stock</button></div>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
