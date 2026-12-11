'use client';
import { use, useState } from 'react';
import Link from 'next/link';
import { Receipt, Printer, IndianRupee, ArrowLeft } from 'lucide-react';
import { useApi } from '@/lib/client';
import { formatINR, formatWt, formatDate } from '@/lib/format';
import { PageHeader, Loading, ErrorAlert, StatusBadge, ProgressBar } from '@/components/ui';
import PaymentModal from '@/components/PaymentModal';

export default function SalePage({ params }) {
  const { id } = use(params);
  const { data: s, error, loading, reload } = useApi(`/api/sales/${id}`);
  const [paying, setPaying] = useState(false);
  if (loading && !s) return <Loading />;
  if (error) return <ErrorAlert error={error} />;
  return (
    <>
      <PageHeader title={`Invoice ${s.invoice_no}`} subtitle={`${s.customer.name} · ${formatDate(s.sale_date)} · ${s.is_interstate ? 'IGST' : 'CGST + SGST'}`} icon={Receipt}>
        <StatusBadge status={s.payment_status} />
        <Link href="/sales" className="btn btn-light btn-sm"><ArrowLeft size={16} /> Sales</Link>
        {s.balance > 0 && <button className="btn btn-outline-primary btn-sm" onClick={() => setPaying(true)}><IndianRupee size={14} /> Record payment</button>}
        <a href={`/invoice/${s.id}`} target="_blank" rel="noreferrer" className="btn btn-primary btn-sm"><Printer size={14} /> Print invoice</a>
      </PageHeader>
      <div className="row g-3">
        <div className="col-xl-8 d-grid gap-3 align-content-start">
          <div className="card"><div className="card-header">Items</div>
            <div className="table-responsive"><table className="table table-sm">
              <thead><tr><th>Description</th><th>HSN</th><th>HUID</th><th>Purity</th><th className="text-end">Net wt</th><th className="text-end">Rate</th><th className="text-end">Making</th><th className="text-end">Stones</th><th className="text-end">Amount</th></tr></thead>
              <tbody>{s.items.map((i) => (
                <tr key={i.id}><td>{i.ornament_id ? <Link href={`/inventory/${i.ornament_id}`}>{i.description}</Link> : <Link href={`/bullion/${i.lot_id}`}>{i.description}</Link>}</td><td>{i.hsn}</td><td className="font-monospace small">{i.huid || '—'}</td><td>{i.purity}</td>
                  <td className="text-end num">{formatWt(i.net_wt)}</td><td className="text-end num">{formatINR(i.rate)}</td><td className="text-end num">{formatINR(i.making_charge)}</td><td className="text-end num">{formatINR(i.stone_value)}</td><td className="text-end num fw-semibold">{formatINR(i.line_total)}</td></tr>))}</tbody>
            </table></div>
          </div>
          {s.old_gold.length > 0 && (
            <div className="card"><div className="card-header">Old gold exchange</div>
              <table className="table table-sm"><thead><tr><th>Description</th><th className="text-end">Gross</th><th className="text-end">Touch</th><th className="text-end">Fine</th><th className="text-end">Rate</th><th className="text-end">Value</th></tr></thead>
                <tbody>{s.old_gold.map((g) => <tr key={g.id}><td>{g.description}</td><td className="text-end num">{formatWt(g.gross_wt)}</td><td className="text-end">{g.touch_pct}%</td><td className="text-end num">{formatWt(g.fine_wt)}</td><td className="text-end num">{formatINR(g.rate)}</td><td className="text-end num">{formatINR(g.value)}</td></tr>)}</tbody></table>
            </div>
          )}
          <div className="card"><div className="card-header">Payments received</div>
            <div className="card-body pb-0"><ProgressBar value={s.paid_amount} max={s.net_payable} /></div>
            <table className="table table-sm"><thead><tr><th>Date</th><th>Mode</th><th>Reference</th><th className="text-end">Amount</th></tr></thead>
              <tbody>{s.payments.length === 0 && <tr><td colSpan={4} className="text-muted small">No payments yet</td></tr>}
                {s.payments.map((p) => <tr key={p.id}><td>{formatDate(p.paid_on)}</td><td>{p.mode}</td><td className="small">{p.reference}</td><td className="text-end num">{formatINR(p.amount)}</td></tr>)}</tbody></table>
          </div>
        </div>
        <div className="col-xl-4">
          <div className="card"><div className="card-header">Totals</div>
            <table className="table table-sm mb-0"><tbody>
              <tr><td>Taxable value</td><td className="text-end num">{formatINR(s.taxable_value)}</td></tr>
              {s.is_interstate ? <tr><td>IGST {s.gst_rate}%</td><td className="text-end num">{formatINR(s.igst)}</td></tr> : <>
                <tr><td>CGST {s.gst_rate / 2}%</td><td className="text-end num">{formatINR(s.cgst)}</td></tr>
                <tr><td>SGST {s.gst_rate / 2}%</td><td className="text-end num">{formatINR(s.sgst)}</td></tr></>}
              <tr className="fw-semibold"><td>Invoice total</td><td className="text-end num">{formatINR(s.invoice_total)}</td></tr>
              <tr><td>Less old gold</td><td className="text-end num">− {formatINR(s.old_gold_value)}</td></tr>
              <tr><td>Round off</td><td className="text-end num">{formatINR(s.round_off)}</td></tr>
              <tr className="fw-bold fs-5"><td>Net payable</td><td className="text-end num">{formatINR(s.net_payable)}</td></tr>
              <tr><td>Received</td><td className="text-end num">{formatINR(s.paid_amount)}</td></tr>
              <tr className="fw-semibold text-danger"><td>Balance</td><td className="text-end num">{formatINR(s.balance)}</td></tr>
            </tbody></table>
            <div className="card-body small text-muted border-top">{s.amount_in_words}</div>
          </div>
          {s.memo_id && <div className="alert alert-info small mt-3">Converted from <Link href={`/memos/${s.memo_id}`}>approval memo</Link>.</div>}
        </div>
      </div>
      {paying && <PaymentModal show title={`Payment against ${s.invoice_no}`} url={`/api/sales/${s.id}/payments`} total={s.net_payable} paid={s.paid_amount} minDate={s.sale_date} modes={['cash', 'upi', 'card', 'bank', 'cheque']} onClose={() => setPaying(false)} onSaved={() => { setPaying(false); reload(); }} />}
    </>
  );
}
