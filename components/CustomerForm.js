'use client';
import { useState } from 'react';
import { api } from '@/lib/client';
import { INDIAN_STATES } from '@/lib/constants';
import { Modal, Field, ErrorAlert } from '@/components/ui';

const EMPTY = { name: '', phone: '', address: '', state: 'Maharashtra', gstin: '', pan: '', aadhaar: '', customer_type: 'retail' };

export default function CustomerForm({ show, customer, onClose, onSaved }) {
  const [form, setForm] = useState(customer ? { ...EMPTY, ...customer, aadhaar: '' } : EMPTY);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const body = {
      name: form.name, phone: form.phone, address: form.address, state: form.state,
      gstin: form.gstin || '', pan: form.pan || '', aadhaar: form.aadhaar || null, customer_type: form.customer_type,
    };
    try {
      const saved = await api(customer ? `/api/customers/${customer.id}` : '/api/customers', { method: customer ? 'PUT' : 'POST', body });
      onSaved?.(saved);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal show={show} onClose={onClose} title={customer ? 'Edit customer' : 'New customer (KYC)'} size="modal-lg"
      footer={<><button className="btn btn-light" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="cust-form" disabled={busy}>Save</button></>}>
      <form id="cust-form" className="row g-3" onSubmit={submit}>
        <div className="col-12"><ErrorAlert error={err} /></div>
        <Field label="Name *"><input className="form-control" required value={form.name} onChange={set('name')} /></Field>
        <Field label="Mobile *"><input className="form-control" required value={form.phone} onChange={set('phone')} placeholder="98XXXXXXXX" /></Field>
        <Field label="Address" className="col-12"><input className="form-control" value={form.address || ''} onChange={set('address')} /></Field>
        <Field label="State * (decides CGST/SGST vs IGST)">
          <select className="form-select" value={form.state} onChange={set('state')}>{INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}</select>
        </Field>
        <Field label="Type">
          <select className="form-select" value={form.customer_type} onChange={set('customer_type')}>
            <option value="retail">Retail customer</option>
            <option value="retailer">Retailer / B2B</option>
          </select>
        </Field>
        <Field label="GSTIN (optional)" className="col-md-4"><input className="form-control text-uppercase" value={form.gstin || ''} onChange={set('gstin')} maxLength={15} /></Field>
        <Field label="PAN" className="col-md-4"><input className="form-control text-uppercase" value={form.pan || ''} onChange={set('pan')} maxLength={10} /></Field>
        <Field label="Aadhaar" className="col-md-4" hint={customer?.aadhaar_last4 ? `On file: XXXX-XXXX-${customer.aadhaar_last4}` : 'Only the last 4 digits are stored'}>
          <input className="form-control" value={form.aadhaar} onChange={set('aadhaar')} maxLength={14} inputMode="numeric" />
        </Field>
      </form>
    </Modal>
  );
}
