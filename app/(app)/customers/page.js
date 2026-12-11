'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Users, Plus, Search } from 'lucide-react';
import { useApi } from '@/lib/client';
import { PageHeader, Loading, ErrorAlert, Empty } from '@/components/ui';
import CustomerForm from '@/components/CustomerForm';

export default function CustomersPage() {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [show, setShow] = useState(false);
  const { data, error, loading, reload } = useApi(`/api/customers?q=${encodeURIComponent(q)}`);

  return (
    <>
      <PageHeader title="Customers" subtitle="KYC records — only the last 4 digits of Aadhaar are ever stored" icon={Users}>
        <button className="btn btn-primary btn-sm" onClick={() => setShow(true)}><Plus size={16} /> New customer</button>
      </PageHeader>
      <div className="card">
        <div className="card-body border-bottom py-2">
          <div className="input-group input-group-sm" style={{ maxWidth: 340 }}>
            <span className="input-group-text"><Search size={14} /></span>
            <input className="form-control" placeholder="Search name or phone" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
        {loading && !data ? <Loading /> : error ? <ErrorAlert error={error} /> : data.length === 0 ? <Empty text="No customers" /> : (
          <div className="table-responsive">
            <table className="table table-hover">
              <thead><tr><th>Name</th><th>Phone</th><th>State</th><th>GSTIN</th><th>PAN</th><th>Aadhaar</th><th>Type</th></tr></thead>
              <tbody>
                {data.map((c) => (
                  <tr key={c.id} className="clickable" onClick={() => router.push(`/customers/${c.id}`)}>
                    <td className="fw-semibold">{c.name}<div className="small text-muted fw-normal">{c.address}</div></td>
                    <td>{c.phone}</td>
                    <td>{c.state}</td>
                    <td className="small">{c.gstin || '—'}</td>
                    <td className="small">{c.pan || '—'}</td>
                    <td className="small">{c.aadhaar_last4 ? `XXXX-XXXX-${c.aadhaar_last4}` : '—'}</td>
                    <td><span className="badge text-bg-light">{c.customer_type}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {show && <CustomerForm show onClose={() => setShow(false)} onSaved={() => { setShow(false); reload(); }} />}
    </>
  );
}
