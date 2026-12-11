'use client';
import { useState } from 'react';
import { api, useApi, todayLocal } from '@/lib/client';
import { PURITIES } from '@/lib/constants';
import { fineWeight } from '@/lib/pricing';
import { formatWt } from '@/lib/format';
import { Modal, Field, ErrorAlert } from '@/components/ui';

export default function IssueJobModal({ karigars, karigarId, onClose, onSaved }) {
  const { data: lots } = useApi('/api/bullion?status=available');
  const [f, setF] = useState({ karigar_id: karigarId || '', lot_id: '', purity: '22K', job_no: '', issue_date: todayLocal(), due_date: '', issued_wt: '', labour_rate: '350', wastage_pct: '2', description: '' });
  const [err, setErr] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const lot = (lots || []).find((l) => l.id === Number(f.lot_id));
  async function submit(e) {
    e.preventDefault();
    try { onSaved(await api('/api/karigar-jobs', { method: 'POST', body: f })); } catch (e2) { setErr(e2.message); }
  }
  return (
    <Modal show title="Issue gold to karigar" onClose={onClose} size="modal-lg" footer={<><button className="btn btn-light" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="job-form">Issue</button></>}>
      <form id="job-form" className="row g-3" onSubmit={submit}>
        <div className="col-12"><ErrorAlert error={err} /></div>
        <Field label="Karigar *"><select className="form-select" required value={f.karigar_id} onChange={set('karigar_id')}><option value="">Select…</option>{karigars.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}</select></Field>
        <Field label="From bullion lot *"><select className="form-select" required value={f.lot_id} onChange={set('lot_id')}><option value="">Select…</option>{(lots || []).map((l) => <option key={l.id} value={l.id}>{l.lot_no} · {l.purity} · {formatWt(l.remaining_wt)} left</option>)}</select></Field>
        <Field label="Weight issued (g) *" className="col-md-4" hint={lot && f.issued_wt ? `= ${formatWt(fineWeight(f.issued_wt, lot.purity))} fine` : ''}><input type="number" step="0.001" min="0.001" className="form-control" required value={f.issued_wt} onChange={set('issued_wt')} /></Field>
        <Field label="Finished purity" className="col-md-4"><select className="form-select" value={f.purity} onChange={set('purity')}>{PURITIES.map((p) => <option key={p}>{p}</option>)}</select></Field>
        <Field label="Job no (auto if blank)" className="col-md-4"><input className="form-control text-uppercase" value={f.job_no} onChange={set('job_no')} /></Field>
        <Field label="Labour ₹ / g" className="col-md-4"><input type="number" step="0.01" min="0" className="form-control" value={f.labour_rate} onChange={set('labour_rate')} /></Field>
        <Field label="Wastage allowed %" className="col-md-4"><input type="number" step="0.01" min="0" max="20" className="form-control" value={f.wastage_pct} onChange={set('wastage_pct')} /></Field>
        <Field label="Issue date" className="col-md-4"><input type="date" className="form-control" value={f.issue_date} onChange={set('issue_date')} /></Field>
        <Field label="Due date" className="col-md-4"><input type="date" className="form-control" value={f.due_date} onChange={set('due_date')} /></Field>
        <Field label="Work description" className="col-md-8"><input className="form-control" value={f.description} onChange={set('description')} /></Field>
      </form>
    </Modal>
  );
}
