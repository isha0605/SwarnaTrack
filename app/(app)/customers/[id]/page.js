'use client';
import { use, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { User, Pencil, Trash2, Plus } from 'lucide-react';
import { api, useApi } from '@/lib/client';
import { formatINR, formatDate } from '@/lib/format';
import { PageHeader, Loading, ErrorAlert, StatusBadge, Empty } from '@/components/ui';
import CustomerForm from '@/components/CustomerForm';

export default function CustomerDetail({ params }) {
  const { id } = use(params);
  const router = useRouter();
  const { data, error, loading, reload } = useApi(`/api/customers/${id}`);
  const [edit, setEdit] = useState(false);
  const [err, setErr] = useState(null);
  if (loading && !data) return <Loading />;
  if (error) return <ErrorAlert error={error} />;
  const { customer: c, sales, memos, loans } = data;
  const due = sales.reduce((a, s) => a + (s.net_payable - s.paid_amount), 0);

  async function remove() {
    if (!confirm('Delete this customer?')) return;
    try {
      await api(`/api/customers/${id}`, { method: 'DELETE' });
      router.push('/customers');
    } catch (e) {
      setErr(e.message);
    }
  }

  return (
    <>
      <PageHeader title={c.name} subtitle={`${c.phone} · ${c.state}`} icon={User}>
        <Link className="btn btn-primary btn-sm" href={`/sales/new?customer=${c.id}`}><Plus size={16} /> New sale</Link>
        <button className="btn btn-outline-primary btn-sm" onClick={() => setEdit(true)}><Pencil size={14} /> Edit</button>
        <button className="btn btn-outline-danger btn-sm" onClick={remove}><Trash2 size={14} /></button>
      </PageHeader>
      <ErrorAlert error={err} onClose={() => setErr(null)} />
      <div className="row g-3">
        <div className="col-lg-4">
          <div className="card">
            <div className="card-header">KYC</div>
            <div className="card-body small">
              <dl className="row mb-0">
                <dt className="col-5">Address</dt><dd className="col-7">{c.address || '—'}</dd>
                <dt className="col-5">GSTIN</dt><dd className="col-7">{c.gstin || '—'}</dd>
                <dt className="col-5">PAN</dt><dd className="col-7">{c.pan || '—'}</dd>
                <dt className="col-5">Aadhaar</dt><dd className="col-7">{c.aadhaar_last4 ? `XXXX-XXXX-${c.aadhaar_last4}` : '—'}</dd>
                <dt className="col-5">Type</dt><dd className="col-7">{c.customer_type}</dd>
                <dt className="col-5">Outstanding</dt><dd className="col-7 fw-semibold">{formatINR(due)}</dd>
              </dl>
            </div>
          </div>
        </div>
        <div className="col-lg-8 d-grid gap-3">
          <div className="card">
            <div className="card-header">Sales</div>
            {sales.length === 0 ? <Empty text="No sales" /> : (
              <table className="table table-sm table-hover">
                <thead><tr><th>Invoice</th><th>Date</th><th className="text-end">Amount</th><th className="text-end">Paid</th><th>Status</th></tr></thead>
                <tbody>{sales.map((s) => (
                  <tr key={s.id} className="clickable" onClick={() => router.push(`/sales/${s.id}`)}>
                    <td>{s.invoice_no}</td><td>{formatDate(s.sale_date)}</td><td className="text-end num">{formatINR(s.net_payable)}</td><td className="text-end num">{formatINR(s.paid_amount)}</td><td><StatusBadge status={s.payment_status} /></td>
                  </tr>))}
                </tbody>
              </table>
            )}
          </div>
          <div className="row g-3">
            <div className="col-md-6"><div className="card h-100"><div className="card-header">Memos</div>
              <ul className="list-group list-group-flush">{memos.length === 0 && <li className="list-group-item text-muted small">None</li>}{memos.map((m) => <li key={m.id} className="list-group-item d-flex justify-content-between"><Link href={`/memos/${m.id}`}>{m.memo_no}</Link><StatusBadge status={m.status} /></li>)}</ul>
            </div></div>
            <div className="col-md-6"><div className="card h-100"><div className="card-header">Girvi loans</div>
              <ul className="list-group list-group-flush">{loans.length === 0 && <li className="list-group-item text-muted small">None</li>}{loans.map((l) => <li key={l.id} className="list-group-item d-flex justify-content-between"><Link href={`/girvi/${l.id}`}>{l.loan_no} · {formatINR(l.principal)}</Link><StatusBadge status={l.status} /></li>)}</ul>
            </div></div>
          </div>
        </div>
      </div>
      {edit && <CustomerForm show customer={c} onClose={() => setEdit(false)} onSaved={() => { setEdit(false); reload(); }} />}
    </>
  );
}
