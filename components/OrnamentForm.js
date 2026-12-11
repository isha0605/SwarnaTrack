'use client';
import { useMemo, useState } from 'react';
import { Save } from 'lucide-react';
import { api, useApi } from '@/lib/client';
import { CATEGORIES, PURITIES } from '@/lib/constants';
import { ornamentPrice, round3 } from '@/lib/pricing';
import { formatINR, formatWt } from '@/lib/format';
import { Field, ErrorAlert } from '@/components/ui';

const EMPTY = { tag_no: '', huid: '', name: '', category: 'Ring', purity: '22K', gross_wt: '', stone_wt: '0', making_type: 'per_gram', making_value: '', stone_value: '0' };

export default function OrnamentForm({ ornament, onSaved, readOnly }) {
  const [f, setF] = useState(ornament ? { ...EMPTY, ...ornament, name: ornament.name || '' } : EMPTY);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const { data: cur } = useApi('/api/rates/current');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const gross = Number(f.gross_wt) || 0;
  const stone = Number(f.stone_wt) || 0;
  const net = gross > 0 && stone < gross ? round3(gross - stone) : 0;
  const rate = cur?.rates?.[f.purity];
  const price = useMemo(() => {
    if (!rate || !net) return null;
    try {
      return ornamentPrice({ net_wt: net, making_type: f.making_type, making_value: Number(f.making_value) || 0, stone_value: Number(f.stone_value) || 0 }, rate);
    } catch {
      return null;
    }
  }, [rate, net, f.making_type, f.making_value, f.stone_value]);

  async function submit(e) {
    e.preventDefault();
    setErr(null);
    if (!net) return setErr('Net weight must be positive: stone weight must be less than gross weight');
    setBusy(true);
    const body = { ...f, gross_wt: gross, stone_wt: stone, net_wt: net, making_value: Number(f.making_value) || 0, stone_value: Number(f.stone_value) || 0 };
    try {
      const saved = await api(ornament ? `/api/ornaments/${ornament.id}` : '/api/ornaments', { method: ornament ? 'PUT' : 'POST', body });
      onSaved?.(saved);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="row g-3" onSubmit={submit}>
      <div className="col-12"><ErrorAlert error={err} /></div>
      <fieldset disabled={readOnly} className="col-lg-8">
        <div className="row g-3">
          <Field label="Tag no *" className="col-md-4"><input className="form-control text-uppercase" required value={f.tag_no} onChange={set('tag_no')} /></Field>
          <Field label="HUID * (6 chars)" className="col-md-4"><input className="form-control text-uppercase" required maxLength={6} pattern="[A-Za-z0-9]{6}" value={f.huid} onChange={set('huid')} /></Field>
          <Field label="Name / design" className="col-md-4"><input className="form-control" value={f.name} onChange={set('name')} /></Field>
          <Field label="Category *" className="col-md-4"><select className="form-select" value={f.category} onChange={set('category')}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Purity *" className="col-md-4"><select className="form-select" value={f.purity} onChange={set('purity')}>{PURITIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <div className="col-md-4" />
          <Field label="Gross wt (g) *" className="col-md-4"><input type="number" step="0.001" min="0.001" className="form-control" required value={f.gross_wt} onChange={set('gross_wt')} /></Field>
          <Field label="Stone wt (g)" className="col-md-4"><input type="number" step="0.001" min="0" className="form-control" value={f.stone_wt} onChange={set('stone_wt')} /></Field>
          <Field label="Net wt (g) = gross − stone" className="col-md-4"><input className="form-control bg-light num" readOnly value={net ? net.toFixed(3) : ''} /></Field>
          <Field label="Making type" className="col-md-4">
            <select className="form-select" value={f.making_type} onChange={set('making_type')}>
              <option value="per_gram">Per gram (₹/g)</option><option value="percent">% of gold value</option><option value="fixed">Fixed (₹)</option>
            </select>
          </Field>
          <Field label={f.making_type === 'percent' ? 'Making %' : 'Making (₹)'} className="col-md-4"><input type="number" step="0.01" min="0" className="form-control" value={f.making_value} onChange={set('making_value')} /></Field>
          <Field label="Stone value (₹)" className="col-md-4"><input type="number" step="0.01" min="0" className="form-control" value={f.stone_value} onChange={set('stone_value')} /></Field>
        </div>
      </fieldset>
      <div className="col-lg-4">
        <div className="card bg-light">
          <div className="card-body small">
            <div className="fw-semibold mb-2">Live price @ today&apos;s rate</div>
            {!rate && <div className="text-danger">No {f.purity} rate entered yet.</div>}
            {price && (
              <table className="table table-sm mb-0">
                <tbody>
                  <tr><td>Net weight</td><td className="text-end num">{formatWt(net)}</td></tr>
                  <tr><td>Rate / g ({f.purity})</td><td className="text-end num">{formatINR(rate)}</td></tr>
                  <tr><td>Gold value</td><td className="text-end num">{formatINR(price.gold_value)}</td></tr>
                  <tr><td>Making</td><td className="text-end num">{formatINR(price.making_charge)}</td></tr>
                  <tr><td>Stones</td><td className="text-end num">{formatINR(price.stone_value)}</td></tr>
                  <tr className="fw-bold"><td>Price (before GST)</td><td className="text-end num">{formatINR(price.total)}</td></tr>
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
      {!readOnly && <div className="col-12"><button className="btn btn-primary" disabled={busy}><Save size={16} /> Save ornament</button></div>}
    </form>
  );
}
