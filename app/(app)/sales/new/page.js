'use client';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ShoppingCart, Search, Trash2, Plus, Scale, Recycle } from 'lucide-react';
import { api, useApi, todayLocal } from '@/lib/client';
import { ornamentPrice, bullionPrice, oldGoldLine, computeSaleTotals, isInterstate, round3 } from '@/lib/pricing';
import { formatINR, formatWt } from '@/lib/format';
import { PageHeader, ErrorAlert, Field } from '@/components/ui';
import CustomerPicker from '@/components/CustomerPicker';

function Pos() {
  const router = useRouter();
  const sp = useSearchParams();
  const memoId = sp.get('memo') ? Number(sp.get('memo')) : null;
  const [customerId, setCustomerId] = useState(sp.get('customer') ? Number(sp.get('customer')) : null);
  const [customer, setCustomer] = useState(null);
  const [date, setDate] = useState(todayLocal());
  const [mode, setMode] = useState('cash');
  const [items, setItems] = useState([]); // {key,type,ornament|lot,weight}
  const [old, setOld] = useState([]);
  const [pay, setPay] = useState({ amount: '', mode: 'cash', reference: '' });
  const [q, setQ] = useState('');
  const [lotPick, setLotPick] = useState({ lot_id: '', weight: '' });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);

  const { data: settings } = useApi('/api/settings');
  const { data: rateData } = useApi(`/api/rates/current?date=${date}`);
  const { data: customers } = useApi('/api/customers');
  const { data: lots } = useApi('/api/bullion?status=available');
  const { data: found } = useApi(q.length >= 1 ? `/api/ornaments?status=in_stock&q=${encodeURIComponent(q)}&limit=12` : null);
  const { data: memo } = useApi(memoId ? `/api/memos/${memoId}` : null);
  const rates = rateData?.rates || {};

  useEffect(() => {
    if (customers && customerId) setCustomer(customers.find((c) => c.id === customerId) || null);
  }, [customers, customerId]);

  // prefill from memo conversion / "Sell" button
  useEffect(() => {
    const ids = (sp.get('ornaments') || sp.get('ornament') || '').split(',').filter(Boolean).map(Number);
    if (!ids.length) return;
    if (memoId && !memo) return;
    (async () => {
      const pieces = memo
        ? memo.items.filter((i) => ids.includes(i.ornament_id) && i.status === 'on_memo').map((i) => ({ ...i, id: i.ornament_id }))
        : await Promise.all(ids.map((id) => api(`/api/ornaments/${id}`)));
      setItems(pieces.map((o) => ({ key: `o${o.id}`, type: 'ornament', ornament: o })));
    })().catch((e) => setErr(e.message));
  }, [memo, memoId, sp]);

  const addOrn = (o) => {
    if (items.some((i) => i.ornament?.id === o.id)) return;
    setItems([...items, { key: `o${o.id}`, type: 'ornament', ornament: o }]);
    setQ('');
  };
  const addLot = () => {
    const lot = lots?.find((l) => l.id === Number(lotPick.lot_id));
    const w = round3(lotPick.weight);
    if (!lot || !(w > 0)) return;
    setItems([...items, { key: `l${lot.id}-${Date.now()}`, type: 'bullion', lot, weight: w }]);
    setLotPick({ lot_id: '', weight: '' });
  };

  const calc = useMemo(() => {
    if (!settings) return null;
    const missing = new Set();
    const lines = items.map((i) => {
      const purity = i.type === 'ornament' ? i.ornament.purity : i.lot.purity;
      const rate = rates[purity];
      if (!rate) {
        missing.add(purity);
        return { gold_value: 0, making_charge: 0, stone_value: 0, total: 0 };
      }
      return i.type === 'ornament' ? ornamentPrice(i.ornament, rate) : bullionPrice(i.weight, rate);
    });
    const oldLines = old.map((g) => {
      const rate = Number(g.rate) || rates['24K'] || 0;
      return { ...g, rate, ...oldGoldLine({ gross_wt: Number(g.gross_wt) || 0, touch_pct: Number(g.touch_pct) || 0, rate }) };
    });
    const interstate = customer ? isInterstate(customer.state, settings.shop.state) : false;
    const totals = computeSaleTotals({ lines, oldGold: oldLines, gstRate: settings.gstRate, interstate });
    return { lines, oldLines, totals, interstate, missing: [...missing] };
  }, [items, old, rates, settings, customer]);

  async function submit() {
    setErr(null);
    setBusy(true);
    try {
      const body = {
        customer_id: customerId,
        sale_date: date,
        payment_mode: mode,
        memo_id: memoId,
        items: items.map((i) => (i.type === 'ornament' ? { type: 'ornament', ornament_id: i.ornament.id } : { type: 'bullion', lot_id: i.lot.id, weight: i.weight })),
        old_gold: old.map((g) => ({ description: g.description || 'Old gold', gross_wt: Number(g.gross_wt), touch_pct: Number(g.touch_pct), ...(g.rate ? { rate: Number(g.rate) } : {}) })),
        payment: pay.amount ? { amount: Number(pay.amount), mode: pay.mode, reference: pay.reference } : null,
      };
      const sale = await api('/api/sales', { method: 'POST', body });
      router.push(`/sales/${sale.id}`);
    } catch (e) {
      setErr(e.message);
      setBusy(false);
    }
  }

  const t = calc?.totals;
  return (
    <>
      <PageHeader title={memoId ? `New sale from memo ${memo?.memo_no || ''}` : 'New sale'} subtitle="Prices use the latest rate on or before the sale date" icon={ShoppingCart} />
      <ErrorAlert error={err} onClose={() => setErr(null)} />
      <div className="row g-3">
        <div className="col-xl-8 d-grid gap-3 align-content-start">
          <div className="card"><div className="card-body row g-3">
            <Field label="Customer *" className="col-md-6"><CustomerPicker value={customerId} disabled={Boolean(memoId)} onChange={(id, c) => { setCustomerId(id); setCustomer(c || null); }} /></Field>
            <Field label="Sale date" className="col-md-3"><input type="date" className="form-control" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
            <Field label="Invoice series" className="col-md-3">
              <select className="form-select" value={mode} onChange={(e) => { setMode(e.target.value); setPay({ ...pay, mode: e.target.value === 'cash' ? 'cash' : 'upi' }); }}>
                <option value="cash">Cash (SJ/C/…)</option><option value="online">Online (SJ/O/…)</option>
              </select>
            </Field>
            {customer && <div className="col-12 small text-muted">Place of supply: <b>{customer.state}</b> → {calc?.interstate ? 'IGST' : 'CGST + SGST'}{customer.gstin ? ` · GSTIN ${customer.gstin}` : ''}</div>}
          </div></div>

          <div className="card">
            <div className="card-header">Items</div>
            <div className="card-body border-bottom row g-2">
              <div className="col-md-6 position-relative">
                <div className="input-group input-group-sm"><span className="input-group-text"><Search size={14} /></span>
                  <input className="form-control" placeholder="Add ornament: tag no, HUID or name" value={q} onChange={(e) => setQ(e.target.value)} /></div>
                {q && found && (
                  <div className="list-group position-absolute w-100 shadow-sm" style={{ zIndex: 10, maxHeight: 280, overflow: 'auto' }}>
                    {found.length === 0 && <div className="list-group-item small text-muted">No in-stock piece matches</div>}
                    {found.map((o) => (
                      <button type="button" key={o.id} className="list-group-item list-group-item-action small d-flex justify-content-between" onClick={() => addOrn(o)}>
                        <span><b>{o.tag_no}</b> · {o.name || o.category} · {o.purity} · {formatWt(o.net_wt)}</span><span className="num">{o.live_price ? formatINR(o.live_price) : ''}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="col-md-6 d-flex gap-2">
                <select className="form-select form-select-sm" value={lotPick.lot_id} onChange={(e) => setLotPick({ ...lotPick, lot_id: e.target.value })}>
                  <option value="">Bullion lot…</option>
                  {(lots || []).map((l) => <option key={l.id} value={l.id}>{l.lot_no} · {l.purity} · {formatWt(l.remaining_wt)} left</option>)}
                </select>
                <input type="number" step="0.001" min="0.001" placeholder="grams" className="form-control form-control-sm" style={{ maxWidth: 110 }} value={lotPick.weight} onChange={(e) => setLotPick({ ...lotPick, weight: e.target.value })} />
                <button type="button" className="btn btn-sm btn-outline-primary text-nowrap" onClick={addLot}><Scale size={14} /> Add</button>
              </div>
            </div>
            <div className="table-responsive">
              <table className="table table-sm align-middle">
                <thead><tr><th>Item</th><th>HSN</th><th>Purity</th><th className="text-end">Net wt</th><th className="text-end">Rate</th><th className="text-end">Gold</th><th className="text-end">Making</th><th className="text-end">Stones</th><th className="text-end">Amount</th><th /></tr></thead>
                <tbody>
                  {items.length === 0 && <tr><td colSpan={10} className="text-center text-muted py-4">Search a tag or add bullion by weight</td></tr>}
                  {items.map((i, idx) => {
                    const l = calc?.lines[idx] || {};
                    const purity = i.type === 'ornament' ? i.ornament.purity : i.lot.purity;
                    return (
                      <tr key={i.key}>
                        <td>{i.type === 'ornament' ? <><b>{i.ornament.tag_no}</b> {i.ornament.name || i.ornament.category}<div className="small text-muted">HUID {i.ornament.huid}</div></> : <>Bullion · lot {i.lot.lot_no}</>}</td>
                        <td className="small">{i.type === 'ornament' ? '7113' : '7108'}</td>
                        <td>{purity}</td>
                        <td className="text-end num">{formatWt(i.type === 'ornament' ? i.ornament.net_wt : i.weight)}</td>
                        <td className="text-end num">{rates[purity] ? formatINR(rates[purity]) : <span className="text-danger">no rate</span>}</td>
                        <td className="text-end num">{formatINR(l.gold_value)}</td>
                        <td className="text-end num">{formatINR(l.making_charge)}</td>
                        <td className="text-end num">{formatINR(l.stone_value)}</td>
                        <td className="text-end num fw-semibold">{formatINR(l.total)}</td>
                        <td><button type="button" className="btn btn-sm btn-link text-danger p-0" onClick={() => setItems(items.filter((x) => x.key !== i.key))}><Trash2 size={15} /></button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-header d-flex align-items-center"><Recycle size={16} className="me-2" /> Old gold exchange <span className="small text-muted fw-normal ms-2">deducted after GST</span>
              <button type="button" className="btn btn-sm btn-outline-primary ms-auto" onClick={() => setOld([...old, { description: 'Old gold ornament', gross_wt: '', touch_pct: '91.6', rate: '' }])}><Plus size={14} /> Add</button></div>
            {old.length > 0 && (
              <table className="table table-sm align-middle">
                <thead><tr><th>Description</th><th>Gross wt</th><th>Touch %</th><th className="text-end">Fine wt</th><th>Rate (₹/g fine)</th><th className="text-end">Value</th><th /></tr></thead>
                <tbody>{old.map((g, idx) => {
                  const ol = calc?.oldLines[idx] || {};
                  const upd = (k) => (e) => setOld(old.map((x, j) => (j === idx ? { ...x, [k]: e.target.value } : x)));
                  return (
                    <tr key={idx}>
                      <td><input className="form-control form-control-sm" value={g.description} onChange={upd('description')} /></td>
                      <td><input type="number" step="0.001" className="form-control form-control-sm" style={{ width: 100 }} value={g.gross_wt} onChange={upd('gross_wt')} /></td>
                      <td><input type="number" step="0.01" max="100" className="form-control form-control-sm" style={{ width: 80 }} value={g.touch_pct} onChange={upd('touch_pct')} /></td>
                      <td className="text-end num">{formatWt(ol.fine_wt)}</td>
                      <td><input type="number" step="0.01" className="form-control form-control-sm" style={{ width: 110 }} placeholder={rates['24K'] || ''} value={g.rate} onChange={upd('rate')} /></td>
                      <td className="text-end num">{formatINR(ol.value)}</td>
                      <td><button type="button" className="btn btn-sm btn-link text-danger p-0" onClick={() => setOld(old.filter((_, j) => j !== idx))}><Trash2 size={15} /></button></td>
                    </tr>
                  );
                })}</tbody>
              </table>
            )}
          </div>
        </div>

        <div className="col-xl-4">
          <div className="pos-total p-4 sticky-top" style={{ top: 16 }}>
            <div className="small text-uppercase opacity-75">Net payable</div>
            <div className="big mb-3">{formatINR(t?.net_payable)}</div>
            <table className="table table-sm small mb-3">
              <tbody>
                <tr><td>Gold value</td><td className="text-end num">{formatINR(t?.gold_value)}</td></tr>
                <tr><td>Making charges</td><td className="text-end num">{formatINR(t?.making_total)}</td></tr>
                <tr><td>Stones</td><td className="text-end num">{formatINR(t?.stone_total)}</td></tr>
                <tr className="fw-semibold"><td>Taxable value</td><td className="text-end num">{formatINR(t?.taxable_value)}</td></tr>
                {calc?.interstate ? (
                  <tr><td>IGST @ {settings?.gstRate}%</td><td className="text-end num">{formatINR(t?.igst)}</td></tr>
                ) : (<>
                  <tr><td>CGST @ {(settings?.gstRate || 0) / 2}%</td><td className="text-end num">{formatINR(t?.cgst)}</td></tr>
                  <tr><td>SGST @ {(settings?.gstRate || 0) / 2}%</td><td className="text-end num">{formatINR(t?.sgst)}</td></tr>
                </>)}
                <tr className="fw-semibold"><td>Invoice total</td><td className="text-end num">{formatINR(t?.invoice_total)}</td></tr>
                <tr><td>Less: old gold</td><td className="text-end num">− {formatINR(t?.old_gold_value)}</td></tr>
                <tr><td>Round off</td><td className="text-end num">{formatINR(t?.round_off)}</td></tr>
              </tbody>
            </table>
            {calc?.missing.length > 0 && <div className="alert alert-warning py-2 small">No rate for {calc.missing.join(', ')} on/before this date.</div>}
            <div className="row g-2 mb-3">
              <div className="col-7"><input type="number" step="0.01" min="0" className="form-control form-control-sm" placeholder="Amount received now" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} /></div>
              <div className="col-5"><select className="form-select form-select-sm" value={pay.mode} onChange={(e) => setPay({ ...pay, mode: e.target.value })}>{['cash', 'upi', 'card', 'bank', 'cheque'].map((m) => <option key={m}>{m}</option>)}</select></div>
              <div className="col-12 d-flex gap-2">
                <button type="button" className="btn btn-sm btn-outline-light" onClick={() => setPay({ ...pay, amount: String(t?.net_payable || '') })}>Full amount</button>
                <button type="button" className="btn btn-sm btn-outline-light" onClick={() => setPay({ ...pay, amount: '' })}>On credit</button>
              </div>
            </div>
            <button type="button" className="btn btn-warning w-100 fw-semibold" disabled={busy || !customerId || items.length === 0 || calc?.missing.length > 0} onClick={submit}>
              {busy ? 'Saving…' : 'Save sale & generate invoice'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

export default function NewSalePage() {
  return <Suspense><Pos /></Suspense>;
}
