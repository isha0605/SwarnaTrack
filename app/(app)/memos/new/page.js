'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileClock, Search } from 'lucide-react';
import { api, useApi, todayLocal } from '@/lib/client';
import { addDays } from '@/lib/dates';
import { formatINR, formatWt } from '@/lib/format';
import { PageHeader, Loading, ErrorAlert, Field } from '@/components/ui';
import CustomerPicker from '@/components/CustomerPicker';

export default function NewMemo() {
  const router = useRouter();
  const [customer, setCustomer] = useState(null);
  const [issue, setIssue] = useState(todayLocal());
  const [due, setDue] = useState(addDays(todayLocal(), 7));
  const [notes, setNotes] = useState('');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState([]);
  const [err, setErr] = useState(null);
  const { data, loading } = useApi(`/api/ornaments?status=in_stock&q=${encodeURIComponent(q)}`);
  const toggle = (id) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  async function submit() {
    setErr(null);
    try {
      const m = await api('/api/memos', { method: 'POST', body: { customer_id: customer, issue_date: issue, due_date: due, notes, ornament_ids: sel } });
      router.push(`/memos/${m.id}`);
    } catch (e) {
      setErr(e.message);
    }
  }
  const chosen = (data || []).filter((o) => sel.includes(o.id));

  return (
    <>
      <PageHeader title="New approval memo" icon={FileClock} />
      <ErrorAlert error={err} onClose={() => setErr(null)} />
      <div className="card mb-3"><div className="card-body row g-3">
        <Field label="Customer / retailer *" className="col-md-5"><CustomerPicker value={customer} onChange={setCustomer} /></Field>
        <Field label="Issue date" className="col-md-2"><input type="date" className="form-control" value={issue} onChange={(e) => setIssue(e.target.value)} /></Field>
        <Field label="Return by" className="col-md-2"><input type="date" className="form-control" value={due} min={issue} onChange={(e) => setDue(e.target.value)} /></Field>
        <Field label="Notes" className="col-md-3"><input className="form-control" value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      </div></div>
      <div className="card">
        <div className="card-header d-flex flex-wrap gap-2 align-items-center">
          <span>Pick in-stock pieces</span>
          <div className="input-group input-group-sm ms-auto" style={{ maxWidth: 260 }}><span className="input-group-text"><Search size={14} /></span><input className="form-control" placeholder="Tag / HUID / name" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        </div>
        {loading && !data ? <Loading /> : (
          <div className="table-responsive" style={{ maxHeight: 420 }}>
            <table className="table table-sm table-hover">
              <thead className="sticky-top"><tr><th /><th>Tag</th><th>Item</th><th>Purity</th><th className="text-end">Net wt</th><th className="text-end">Live price</th></tr></thead>
              <tbody>{(data || []).map((o) => (
                <tr key={o.id} className="clickable" onClick={() => toggle(o.id)}>
                  <td><input type="checkbox" className="form-check-input" readOnly checked={sel.includes(o.id)} /></td>
                  <td className="fw-semibold">{o.tag_no}</td><td>{o.name || o.category}</td><td>{o.purity}</td>
                  <td className="text-end num">{formatWt(o.net_wt)}</td><td className="text-end num">{o.live_price ? formatINR(o.live_price) : '—'}</td>
                </tr>))}</tbody>
            </table>
          </div>
        )}
        <div className="card-footer d-flex justify-content-between align-items-center">
          <span className="small">{sel.length} piece(s) · {formatWt(chosen.reduce((a, o) => a + o.net_wt, 0))} · approx. {formatINR(chosen.reduce((a, o) => a + (o.live_price || 0), 0))}</span>
          <button className="btn btn-primary" disabled={!customer || sel.length === 0} onClick={submit}>Issue memo</button>
        </div>
      </div>
    </>
  );
}
