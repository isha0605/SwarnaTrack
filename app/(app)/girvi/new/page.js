'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Landmark, Plus, Trash2 } from 'lucide-react';
import { api, todayLocal } from '@/lib/client';
import { PURITIES } from '@/lib/constants';
import { formatINR } from '@/lib/format';
import { PageHeader, ErrorAlert, Field } from '@/components/ui';
import CustomerPicker from '@/components/CustomerPicker';

export default function NewLoan() {
  const router = useRouter();
  const [customer, setCustomer] = useState(null);
  const [date, setDate] = useState(todayLocal());
  const [rate, setRate] = useState('1.5');
  const [principal, setPrincipal] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState([{ description: '', purity: '22K', gross_wt: '', net_wt: '' }]);
  const [quote, setQuote] = useState(null);
  const [err, setErr] = useState(null);

  useEffect(() => {
    const valid = items.filter((i) => Number(i.net_wt) > 0);
    if (!valid.length) { setQuote(null); return undefined; }
    const t = setTimeout(() => {
      api('/api/girvi/quote', { method: 'POST', body: { date, items: valid.map((i) => ({ purity: i.purity, net_wt: Number(i.net_wt), gross_wt: Number(i.gross_wt) || Number(i.net_wt) })) } })
        .then(setQuote).catch((e) => setErr(e.message));
    }, 300);
    return () => clearTimeout(t);
  }, [items, date]);

  const upd = (idx, k) => (e) => setItems(items.map((x, j) => (j === idx ? { ...x, [k]: e.target.value } : x)));
  const over = quote && Number(principal) > quote.maxPrincipal;

  async function submit(e) {
    e.preventDefault();
    setErr(null);
    try {
      const r = await api('/api/girvi', { method: 'POST', body: { customer_id: customer, start_date: date, principal: Number(principal), interest_rate_pm: Number(rate), notes, items } });
      router.push(`/girvi/${r.id}`);
    } catch (e2) { setErr(e2.message); }
  }

  return (
    <>
      <PageHeader title="New girvi loan" subtitle="Pledged gold is valued at the rate on the loan date" icon={Landmark} />
      <ErrorAlert error={err} onClose={() => setErr(null)} />
      <form onSubmit={submit} className="row g-3">
        <div className="col-xl-8 d-grid gap-3 align-content-start">
          <div className="card"><div className="card-body row g-3">
            <Field label="Customer *" className="col-md-6"><CustomerPicker value={customer} onChange={setCustomer} /></Field>
            <Field label="Loan date" className="col-md-3"><input type="date" className="form-control" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
            <Field label="Interest % per month" className="col-md-3"><input type="number" step="0.01" min="0.01" max="5" className="form-control" value={rate} onChange={(e) => setRate(e.target.value)} /></Field>
            <Field label="Notes" className="col-12"><input className="form-control" value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
          </div></div>
          <div className="card"><div className="card-header d-flex">Pledged ornaments<button type="button" className="btn btn-sm btn-outline-primary ms-auto" onClick={() => setItems([...items, { description: '', purity: '22K', gross_wt: '', net_wt: '' }])}><Plus size={14} /> Add</button></div>
            <table className="table table-sm align-middle mb-0"><thead><tr><th>Description</th><th>Purity</th><th>Gross wt</th><th>Net wt</th><th className="text-end">Rate</th><th className="text-end">Value</th><th /></tr></thead>
              <tbody>{items.map((i, idx) => (
                <tr key={idx}>
                  <td><input className="form-control form-control-sm" required value={i.description} onChange={upd(idx, 'description')} placeholder="e.g. Mangalsutra" /></td>
                  <td><select className="form-select form-select-sm" value={i.purity} onChange={upd(idx, 'purity')}>{PURITIES.map((p) => <option key={p}>{p}</option>)}</select></td>
                  <td><input type="number" step="0.001" className="form-control form-control-sm" required value={i.gross_wt} onChange={upd(idx, 'gross_wt')} /></td>
                  <td><input type="number" step="0.001" className="form-control form-control-sm" required value={i.net_wt} onChange={upd(idx, 'net_wt')} /></td>
                  <td className="text-end num">{quote?.items?.[idx] ? formatINR(quote.items[idx].rate) : ''}</td>
                  <td className="text-end num">{quote?.items?.[idx] ? formatINR(quote.items[idx].value) : ''}</td>
                  <td>{items.length > 1 && <button type="button" className="btn btn-sm btn-link text-danger p-0" onClick={() => setItems(items.filter((_, j) => j !== idx))}><Trash2 size={15} /></button>}</td>
                </tr>))}</tbody></table>
          </div>
        </div>
        <div className="col-xl-4">
          <div className="pos-total p-4">
            <div className="small text-uppercase opacity-75">Valuation</div>
            <div className="big">{formatINR(quote?.valuation)}</div>
            <div className="small mb-3">Max loan @ {quote?.maxLtvPercent ?? 75}% LTV: <b>{formatINR(quote?.maxPrincipal)}</b></div>
            <label className="small mb-1">Principal (₹)</label>
            <div className="d-flex gap-2 mb-2">
              <input type="number" step="1" min="1" className={`form-control ${over ? 'is-invalid' : ''}`} required value={principal} onChange={(e) => setPrincipal(e.target.value)} />
              <button type="button" className="btn btn-outline-light btn-sm text-nowrap" onClick={() => setPrincipal(String(Math.floor(quote?.maxPrincipal || 0)))}>Max</button>
            </div>
            {over && <div className="small text-warning mb-2">Above the {quote.maxLtvPercent}% LTV limit</div>}
            {principal && <div className="small mb-3">Interest ≈ {formatINR((Number(principal) * Number(rate)) / 100)} / month ({formatINR((Number(principal) * Number(rate)) / 100 / 30)} / day)</div>}
            <button className="btn btn-warning w-100 fw-semibold" disabled={!customer || over || !principal}>Create loan</button>
          </div>
        </div>
      </form>
    </>
  );
}
