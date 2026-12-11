'use client';
import { useState } from 'react';
import { TrendingUp, Save, Trash2 } from 'lucide-react';
import { api, useApi, todayLocal } from '@/lib/client';
import { formatINR, formatDate } from '@/lib/format';
import { PURITIES, PURITY_FACTORS } from '@/lib/constants';
import { PageHeader, Loading, ErrorAlert, Field, Empty } from '@/components/ui';

export default function RatesPage() {
  const { data, error, loading, reload } = useApi('/api/rates');
  const [date, setDate] = useState(todayLocal());
  const [vals, setVals] = useState({ '24K': '', '22K': '', '18K': '', '14K': '' });
  const [msg, setMsg] = useState(null);
  const [err, setErr] = useState(null);

  function fillFrom24() {
    const r = Number(vals['24K']);
    if (!r) return;
    const next = { '24K': vals['24K'] };
    for (const p of ['22K', '18K', '14K']) next[p] = Math.round((r * PURITY_FACTORS[p]) / PURITY_FACTORS['24K']);
    setVals(next);
  }

  function edit(row) {
    setDate(row.rate_date);
    setVals(Object.fromEntries(PURITIES.map((p) => [p, row[p] ?? ''])));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function save(e) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    const rates = PURITIES.filter((p) => vals[p] !== '' && vals[p] !== null).map((p) => ({ purity: p, rate_per_gram: Number(vals[p]) }));
    try {
      await api('/api/rates', { method: 'POST', body: { rate_date: date, rates } });
      setMsg(`Saved ${rates.length} rate(s) for ${formatDate(date)}`);
      reload();
    } catch (e2) {
      setErr(e2.message);
    }
  }

  async function remove(d) {
    if (!confirm(`Delete all rates for ${formatDate(d)}?`)) return;
    try {
      await api(`/api/rates/${d}`, { method: 'DELETE' });
      reload();
    } catch (e2) {
      setErr(e2.message);
    }
  }

  return (
    <>
      <PageHeader title="Daily Gold Rates" subtitle="Rate per gram for each purity. Sales use the latest rate on or before the sale date." icon={TrendingUp} />
      <div className="card mb-4">
        <div className="card-header">Enter rates</div>
        <div className="card-body">
          <ErrorAlert error={err} onClose={() => setErr(null)} />
          {msg && <div className="alert alert-success py-2">{msg}</div>}
          <form className="row g-3 align-items-end" onSubmit={save}>
            <Field label="Date" className="col-md-2">
              <input type="date" className="form-control" value={date} onChange={(e) => setDate(e.target.value)} required />
            </Field>
            {PURITIES.map((p) => (
              <Field key={p} label={`${p} (₹/g) · ${PURITY_FACTORS[p]}`} className="col-md-2">
                <input type="number" step="0.01" min="0" className="form-control" value={vals[p]} onChange={(e) => setVals({ ...vals, [p]: e.target.value })} onBlur={p === '24K' ? undefined : undefined} />
              </Field>
            ))}
            <div className="col-md-2 d-flex gap-2">
              <button type="button" className="btn btn-outline-secondary btn-sm" onClick={fillFrom24} title="Derive other purities from 24K using purity factors">Derive</button>
              <button className="btn btn-primary"><Save size={16} /> Save</button>
            </div>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-header">Rate history</div>
        {loading && !data ? <Loading /> : error ? <ErrorAlert error={error} /> : data.length === 0 ? <Empty text="No rates yet" /> : (
          <div className="table-responsive" style={{ maxHeight: 520 }}>
            <table className="table table-hover table-sm">
              <thead className="sticky-top"><tr><th>Date</th>{PURITIES.map((p) => <th key={p} className="text-end">{p}</th>)}<th /></tr></thead>
              <tbody>
                {data.map((r) => (
                  <tr key={r.rate_date}>
                    <td className="clickable" onClick={() => edit(r)}>{formatDate(r.rate_date)}</td>
                    {PURITIES.map((p) => <td key={p} className="text-end num">{r[p] ? formatINR(r[p]) : '—'}</td>)}
                    <td className="text-end">
                      <button className="btn btn-sm btn-link text-danger p-0" onClick={() => remove(r.rate_date)} aria-label="Delete"><Trash2 size={15} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
