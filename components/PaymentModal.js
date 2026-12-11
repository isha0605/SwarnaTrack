'use client';
import { useState } from 'react';
import { api, todayLocal } from '@/lib/client';
import { formatINR } from '@/lib/format';
import { round2 } from '@/lib/pricing';
import { Modal, Field, ErrorAlert, ProgressBar } from '@/components/ui';

/**
 * Generic instalment modal used for supplier payments (bullion lots) and
 * customer payments (sales). Quick buttons fill 25/50/75/100% of the BALANCE due.
 */
export default function PaymentModal({ show, onClose, onSaved, title, url, total, paid, minDate, modes }) {
  const balance = round2(total - paid);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayLocal());
  const [mode, setMode] = useState(modes[0]);
  const [reference, setReference] = useState('');
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      await api(url, { method: 'POST', body: { amount: Number(amount), paid_on: date, mode, reference } });
      onSaved?.();
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal show={show} onClose={onClose} title={title}
      footer={<><button className="btn btn-light" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="pay-form" disabled={busy || !amount}>Record payment</button></>}>
      <div className="mb-3">
        <div className="d-flex justify-content-between small mb-1">
          <span>Paid {formatINR(paid)} of {formatINR(total)}</span>
          <span className="fw-semibold">Balance {formatINR(balance)}</span>
        </div>
        <ProgressBar value={paid} max={total} />
      </div>
      <form id="pay-form" className="row g-3" onSubmit={submit}>
        <div className="col-12"><ErrorAlert error={err} /></div>
        <div className="col-12 d-flex gap-2 flex-wrap">
          {[25, 50, 75, 100].map((p) => (
            <button type="button" key={p} className="btn btn-sm btn-outline-primary" onClick={() => setAmount(String(round2((balance * p) / 100)))}>{p}%</button>
          ))}
        </div>
        <Field label="Amount (₹)"><input type="number" step="0.01" min="0.01" className="form-control" required value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label="Date"><input type="date" className="form-control" required min={minDate} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Mode"><select className="form-select" value={mode} onChange={(e) => setMode(e.target.value)}>{modes.map((m) => <option key={m}>{m}</option>)}</select></Field>
        <Field label="Reference"><input className="form-control" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="UTR / cheque no." /></Field>
      </form>
    </Modal>
  );
}
