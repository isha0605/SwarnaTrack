'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Landmark, Plus } from 'lucide-react';
import { useApi } from '@/lib/client';
import { formatINR, formatWt, formatDate } from '@/lib/format';
import { PageHeader, Loading, ErrorAlert, StatusBadge, Tabs, Empty } from '@/components/ui';

export default function GirviPage() {
  const router = useRouter();
  const [tab, setTab] = useState('active');
  const { data, error, loading } = useApi('/api/girvi');
  const rows = (data || []).filter((l) => l.status === tab);
  const sum = (k) => rows.reduce((a, l) => a + l[k], 0);
  return (
    <>
      <PageHeader title="Girvi (Gold Loans)" subtitle="Simple monthly interest, accrued daily at rate ÷ 30. Payments clear interest first, then principal." icon={Landmark}>
        <Link href="/girvi/new" className="btn btn-primary btn-sm"><Plus size={16} /> New loan</Link>
      </PageHeader>
      <Tabs tabs={[{ key: 'active', label: 'Active' }, { key: 'released', label: 'Released' }]} active={tab} onChange={setTab} />
      <div className="card">
        {loading && !data ? <Loading /> : error ? <ErrorAlert error={error} /> : rows.length === 0 ? <Empty text="No loans" /> : (
          <div className="table-responsive"><table className="table table-hover">
            <thead><tr><th>Loan</th><th>Customer</th><th>Start</th><th className="text-end">Gold (net)</th><th className="text-end">Valuation</th><th className="text-end">Principal</th><th className="text-end">Rate</th><th className="text-end">Principal o/s</th><th className="text-end">Interest o/s</th><th className="text-end">Total o/s</th><th>Status</th></tr></thead>
            <tbody>{rows.map((l) => (
              <tr key={l.id} className="clickable" onClick={() => router.push(`/girvi/${l.id}`)}>
                <td className="fw-semibold text-nowrap">{l.loan_no}</td><td>{l.customer_name}<div className="small text-muted">{l.customer_phone}</div></td>
                <td>{formatDate(l.start_date)}</td><td className="text-end num">{formatWt(l.net_wt)}</td><td className="text-end num">{formatINR(l.valuation)}</td>
                <td className="text-end num">{formatINR(l.principal)}<div className="small text-muted">LTV {l.ltv_pct}%</div></td><td className="text-end">{l.interest_rate_pm}% pm</td>
                <td className="text-end num">{formatINR(l.principal_outstanding)}</td><td className="text-end num">{formatINR(l.interest_outstanding)}</td><td className="text-end num fw-semibold">{formatINR(l.total_outstanding)}</td>
                <td><StatusBadge status={l.status} />{l.interest_overdue && <div><StatusBadge status="overdue" label={`Interest ${l.days_since_interest_paid}d`} /></div>}</td>
              </tr>))}</tbody>
            {tab === 'active' && <tfoot><tr className="fw-semibold"><td colSpan={7}>Total</td><td className="text-end num">{formatINR(sum('principal_outstanding'))}</td><td className="text-end num">{formatINR(sum('interest_outstanding'))}</td><td className="text-end num">{formatINR(sum('total_outstanding'))}</td><td /></tr></tfoot>}
          </table></div>
        )}
      </div>
    </>
  );
}
