'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FileClock, Plus } from 'lucide-react';
import { useApi } from '@/lib/client';
import { formatWt, formatDate } from '@/lib/format';
import { PageHeader, Loading, ErrorAlert, StatusBadge, Tabs, Empty } from '@/components/ui';

export default function MemosPage() {
  const router = useRouter();
  const [tab, setTab] = useState('active');
  const { data, error, loading } = useApi('/api/memos');
  const rows = (data || []).filter((m) => m.status === tab);
  const count = (s) => (data || []).filter((m) => m.status === s).length;
  return (
    <>
      <PageHeader title="Approval Memos" subtitle="Ornaments given on approval are reserved — they cannot be sold or memo'd to anyone else" icon={FileClock}>
        <Link href="/memos/new" className="btn btn-primary btn-sm"><Plus size={16} /> New memo</Link>
      </PageHeader>
      <Tabs tabs={[{ key: 'active', label: 'Active', count: count('active') }, { key: 'returned', label: 'Returned', count: count('returned') }, { key: 'converted', label: 'Converted', count: count('converted') }]} active={tab} onChange={setTab} />
      <div className="card">
        {loading && !data ? <Loading /> : error ? <ErrorAlert error={error} /> : rows.length === 0 ? <Empty text={`No ${tab} memos`} /> : (
          <div className="table-responsive">
            <table className="table table-hover">
              <thead><tr><th>Memo</th><th>Customer</th><th>Issued</th><th>Due</th><th className="text-end">Pieces</th><th className="text-end">Still out</th><th className="text-end">Net wt out</th><th>Status</th></tr></thead>
              <tbody>
                {rows.map((m) => (
                  <tr key={m.id} className="clickable" onClick={() => router.push(`/memos/${m.id}`)}>
                    <td className="fw-semibold">{m.memo_no}</td>
                    <td>{m.customer_name}<div className="small text-muted">{m.customer_phone}</div></td>
                    <td>{formatDate(m.issue_date)}</td>
                    <td className={m.overdue ? 'text-danger fw-semibold' : ''}>{formatDate(m.due_date)}</td>
                    <td className="text-end">{m.item_count}</td>
                    <td className="text-end">{m.open_count}</td>
                    <td className="text-end num">{formatWt(m.open_wt)}</td>
                    <td><StatusBadge status={m.status} />{m.overdue && <span className="ms-1"><StatusBadge status="overdue" /></span>}</td>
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
