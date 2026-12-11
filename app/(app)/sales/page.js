'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShoppingCart, Plus, Search } from 'lucide-react';
import { useApi } from '@/lib/client';
import { formatINR, formatDate } from '@/lib/format';
import { PageHeader, Loading, ErrorAlert, StatusBadge, Empty } from '@/components/ui';

export default function SalesPage() {
  const router = useRouter();
  const [f, setF] = useState({ q: '', status: '', from: '', to: '' });
  const { data, error, loading } = useApi(`/api/sales?${new URLSearchParams(f)}`);
  const sum = (k) => (data || []).reduce((a, s) => a + Number(s[k]), 0);
  return (
    <>
      <PageHeader title="Sales" subtitle="Invoices are numbered per payment mode and financial year" icon={ShoppingCart}>
        <Link href="/sales/new" className="btn btn-primary btn-sm"><Plus size={16} /> New sale</Link>
      </PageHeader>
      <div className="card">
        <div className="card-body border-bottom py-2 d-flex flex-wrap gap-2 align-items-center">
          <div className="input-group input-group-sm" style={{ maxWidth: 260 }}><span className="input-group-text"><Search size={14} /></span>
            <input className="form-control" placeholder="Invoice no or customer" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} /></div>
          <select className="form-select form-select-sm w-auto" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
            <option value="">All payments</option><option value="unpaid">Unpaid</option><option value="partial">Partial</option><option value="paid">Paid</option>
          </select>
          <input type="date" className="form-control form-control-sm w-auto" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />
          <span className="small text-muted">to</span>
          <input type="date" className="form-control form-control-sm w-auto" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} />
          {data && <span className="ms-auto small">Total {formatINR(sum('net_payable'))} · received {formatINR(sum('paid_amount'))} · <b>due {formatINR(sum('balance'))}</b></span>}
        </div>
        {loading && !data ? <Loading /> : error ? <ErrorAlert error={error} /> : data.length === 0 ? <Empty text="No sales" /> : (
          <div className="table-responsive">
            <table className="table table-hover">
              <thead><tr><th>Invoice</th><th>Date</th><th>Customer</th><th className="text-end">Taxable</th><th className="text-end">GST</th><th className="text-end">Old gold</th><th className="text-end">Net payable</th><th className="text-end">Balance</th><th>Payment</th></tr></thead>
              <tbody>{data.map((s) => (
                <tr key={s.id} className="clickable" onClick={() => router.push(`/sales/${s.id}`)}>
                  <td className="fw-semibold text-nowrap">{s.invoice_no}</td>
                  <td>{formatDate(s.sale_date)}</td>
                  <td>{s.customer_name}</td>
                  <td className="text-end num">{formatINR(s.taxable_value)}</td>
                  <td className="text-end num">{formatINR(s.cgst + s.sgst + s.igst)}</td>
                  <td className="text-end num">{s.old_gold_value ? formatINR(s.old_gold_value) : '—'}</td>
                  <td className="text-end num fw-semibold">{formatINR(s.net_payable)}</td>
                  <td className="text-end num">{formatINR(s.balance)}</td>
                  <td><StatusBadge status={s.payment_status} /></td>
                </tr>))}</tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
