'use client';
import { use, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Hammer, Send, ArrowLeft } from 'lucide-react';
import { useApi } from '@/lib/client';
import { formatINR, formatWt, formatDate } from '@/lib/format';
import { PageHeader, Loading, ErrorAlert, StatCard, StatusBadge } from '@/components/ui';
import IssueJobModal from '@/components/IssueJobModal';

export default function KarigarLedger({ params }) {
  const { id } = use(params);
  const router = useRouter();
  const { data, error, loading } = useApi(`/api/karigars/${id}`);
  const [issuing, setIssuing] = useState(false);
  if (loading && !data) return <Loading />;
  if (error) return <ErrorAlert error={error} />;
  const { karigar: k, summary: s, bill, entries, jobs } = data;
  return (
    <>
      <PageHeader title={k.name} subtitle={`Karigar ledger · ${k.speciality || ''} ${k.gstin ? `· GSTIN ${k.gstin}` : ''}`} icon={Hammer}>
        <Link href="/karigars" className="btn btn-light btn-sm"><ArrowLeft size={16} /> Karigars</Link>
        <button className="btn btn-primary btn-sm" onClick={() => setIssuing(true)}><Send size={14} /> Issue gold</button>
      </PageHeader>
      <div className="row g-3 mb-3">
        <div className="col-md"><StatCard label="Fine gold issued" value={formatWt(s.fine_issued)} /></div>
        <div className="col-md"><StatCard label="Fine received back" value={formatWt(s.fine_received)} tone="green" sub="net wt × purity factor" /></div>
        <div className="col-md"><StatCard label="Wastage allowed" value={formatWt(s.wastage_allowed)} tone="blue" /></div>
        <div className="col-md"><StatCard label="Balance karigar owes" value={formatWt(s.balance)} tone="red" sub="fine gold" /></div>
        <div className="col-md"><StatCard label="Labour bill" value={formatINR(bill.total)} tone="purple" sub={`${formatINR(bill.labour)} + GST ${bill.gst_rate}% ${formatINR(bill.gst)}`} /></div>
      </div>
      <div className="row g-3">
        <div className="col-xl-8"><div className="card"><div className="card-header">Fine gold ledger</div>
          <div className="table-responsive"><table className="table table-sm">
            <thead><tr><th>Date</th><th>Entry</th><th>Ref</th><th className="text-end">Weight</th><th className="text-end">Fine out</th><th className="text-end">Fine in</th><th className="text-end">Wastage</th><th className="text-end">Labour</th><th className="text-end">Balance</th></tr></thead>
            <tbody>{entries.map((e, i) => (
              <tr key={i}><td>{formatDate(e.date)}</td><td>{e.type === 'issue' ? <span className="badge text-bg-warning">Issue</span> : <span className="badge text-bg-success">Receipt</span>}</td><td className="small">{e.ref}</td>
                <td className="text-end num">{formatWt(e.weight)}</td><td className="text-end num">{e.fine_out ? formatWt(e.fine_out) : ''}</td><td className="text-end num">{e.fine_in ? formatWt(e.fine_in) : ''}</td>
                <td className="text-end num">{e.wastage ? formatWt(e.wastage) : ''}</td><td className="text-end num">{e.labour ? formatINR(e.labour) : ''}</td><td className="text-end num fw-semibold">{formatWt(e.balance)}</td></tr>))}</tbody>
          </table></div></div></div>
        <div className="col-xl-4"><div className="card"><div className="card-header">Jobs</div>
          <ul className="list-group list-group-flush">{jobs.map((j) => (
            <li key={j.id} className="list-group-item d-flex justify-content-between align-items-center clickable" onClick={() => router.push(`/karigars/jobs/${j.id}`)}>
              <span><b>{j.job_no}</b><div className="small text-muted">{formatDate(j.issue_date)} · {formatWt(j.issued_wt)} · {j.purity}</div></span><StatusBadge status={j.status} /></li>))}</ul>
        </div></div>
      </div>
      {issuing && <IssueJobModal karigars={[k]} karigarId={k.id} onClose={() => setIssuing(false)} onSaved={(j) => router.push(`/karigars/jobs/${j.id}`)} />}
    </>
  );
}
