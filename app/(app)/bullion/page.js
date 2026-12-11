'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Boxes, Plus, IndianRupee } from 'lucide-react';
import { api, useApi, todayLocal } from '@/lib/client';
import { PURITIES } from '@/lib/constants';
import { formatINR, formatWt, formatDate } from '@/lib/format';
import { PageHeader, Loading, ErrorAlert, StatusBadge, Modal, Field, ProgressBar, Empty } from '@/components/ui';
import PaymentModal from '@/components/PaymentModal';

function NewLot({ onClose, onSaved }) {
  const [f, setF] = useState({ lot_no: '', supplier_name: '', purity: '24K', total_wt: '', cost_per_gram: '', purchase_date: todayLocal(), due_date: '', notes: '' });
  const [err, setErr] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function submit(e) {
    e.preventDefault();
    try {
      await api('/api/bullion', { method: 'POST', body: f });
      onSaved();
    } catch (e2) {
      setErr(e2.message);
    }
  }
  const cost = (Number(f.total_wt) || 0) * (Number(f.cost_per_gram) || 0);
  return (
    <Modal show title="New bullion lot" onClose={onClose} size="modal-lg"
      footer={<><button className="btn btn-light" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="lot-form">Save lot</button></>}>
      <form id="lot-form" className="row g-3" onSubmit={submit}>
        <div className="col-12"><ErrorAlert error={err} /></div>
        <Field label="Lot no *" className="col-md-4"><input className="form-control text-uppercase" required value={f.lot_no} onChange={set('lot_no')} /></Field>
        <Field label="Supplier *" className="col-md-8"><input className="form-control" required value={f.supplier_name} onChange={set('supplier_name')} /></Field>
        <Field label="Purity" className="col-md-4"><select className="form-select" value={f.purity} onChange={set('purity')}>{PURITIES.map((p) => <option key={p}>{p}</option>)}</select></Field>
        <Field label="Total weight (g) *" className="col-md-4"><input type="number" step="0.001" min="0.001" className="form-control" required value={f.total_wt} onChange={set('total_wt')} /></Field>
        <Field label="Cost per gram (₹) *" className="col-md-4"><input type="number" step="0.01" min="0.01" className="form-control" required value={f.cost_per_gram} onChange={set('cost_per_gram')} /></Field>
        <Field label="Purchase date" className="col-md-4"><input type="date" className="form-control" required value={f.purchase_date} onChange={set('purchase_date')} /></Field>
        <Field label="Payment due" className="col-md-4"><input type="date" className="form-control" value={f.due_date} onChange={set('due_date')} /></Field>
        <Field label="Total cost" className="col-md-4"><input className="form-control bg-light" readOnly value={formatINR(cost)} /></Field>
      </form>
    </Modal>
  );
}

export default function BullionPage() {
  const router = useRouter();
  const { data, error, loading, reload } = useApi('/api/bullion');
  const [adding, setAdding] = useState(false);
  const [paying, setPaying] = useState(null);
  return (
    <>
      <PageHeader title="Bullion Lots" subtitle="Fine gold / bars bought by weight — sold or issued to karigars by the gram" icon={Boxes}>
        <button className="btn btn-primary btn-sm" onClick={() => setAdding(true)}><Plus size={16} /> New lot</button>
      </PageHeader>
      <div className="card">
        {loading && !data ? <Loading /> : error ? <ErrorAlert error={error} /> : data.length === 0 ? <Empty text="No bullion lots" /> : (
          <div className="table-responsive">
            <table className="table table-hover">
              <thead><tr><th>Lot</th><th>Supplier</th><th>Purity</th><th className="text-end">Total</th><th className="text-end">Remaining</th><th className="text-end">Cost / g</th><th style={{ minWidth: 200 }}>Supplier payment</th><th>Status</th><th /></tr></thead>
              <tbody>
                {data.map((l) => (
                  <tr key={l.id} className="clickable" onClick={() => router.push(`/bullion/${l.id}`)}>
                    <td className="fw-semibold">{l.lot_no}<div className="small text-muted fw-normal">{formatDate(l.purchase_date)}</div></td>
                    <td>{l.supplier_name}</td>
                    <td><span className="badge text-bg-light">{l.purity}</span></td>
                    <td className="text-end num">{formatWt(l.total_wt)}</td>
                    <td className="text-end num fw-semibold">{formatWt(l.remaining_wt)}</td>
                    <td className="text-end num">{formatINR(l.cost_per_gram)}</td>
                    <td>
                      <div className="small d-flex justify-content-between"><span className="num">{formatINR(l.paid_amount)}</span><span className="text-muted num">of {formatINR(l.total_cost)}</span></div>
                      <ProgressBar value={l.paid_amount} max={l.total_cost} />
                    </td>
                    <td><StatusBadge status={l.payment_status} /></td>
                    <td onClick={(e) => e.stopPropagation()}>
                      {l.payment_status !== 'paid' && <button className="btn btn-sm btn-outline-primary" onClick={() => setPaying(l)}><IndianRupee size={14} /> Pay</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {adding && <NewLot onClose={() => setAdding(false)} onSaved={() => { setAdding(false); reload(); }} />}
      {paying && (
        <PaymentModal show title={`Pay supplier — lot ${paying.lot_no}`} url={`/api/bullion/${paying.id}/payments`} total={paying.total_cost} paid={paying.paid_amount}
          minDate={paying.purchase_date} modes={['bank', 'cash', 'upi', 'cheque', 'metal']} onClose={() => setPaying(null)} onSaved={() => { setPaying(null); reload(); }} />
      )}
    </>
  );
}
