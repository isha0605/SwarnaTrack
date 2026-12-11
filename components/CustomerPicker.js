'use client';
import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { useApi } from '@/lib/client';
import CustomerForm from '@/components/CustomerForm';

export default function CustomerPicker({ value, onChange, disabled }) {
  const { data, reload } = useApi('/api/customers');
  const [adding, setAdding] = useState(false);
  return (
    <div className="input-group">
      <select className="form-select" value={value || ''} disabled={disabled} required onChange={(e) => onChange(Number(e.target.value), data.find((c) => c.id === Number(e.target.value)))}>
        <option value="">Select customer…</option>
        {(data || []).map((c) => <option key={c.id} value={c.id}>{c.name} · {c.phone} · {c.state}</option>)}
      </select>
      {!disabled && <button type="button" className="btn btn-outline-secondary" onClick={() => setAdding(true)} title="New customer"><UserPlus size={16} /></button>}
      {adding && <CustomerForm show onClose={() => setAdding(false)} onSaved={async (c) => { setAdding(false); await reload(); onChange(c.id, c); }} />}
    </div>
  );
}
