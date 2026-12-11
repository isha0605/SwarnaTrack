'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Hammer, Plus, Send } from 'lucide-react';
import { api, useApi } from '@/lib/client';
import { formatWt } from '@/lib/format';
import { PageHeader, Loading, ErrorAlert, Modal, Field, Empty, StatusBadge, Tabs } from '@/components/ui';
import IssueJobModal from '@/components/IssueJobModal';

function NewKarigar({ onClose, onSaved }) {
  const [f, setF] = useState({ name: '', phone: '', address: '', gstin: '', speciality: '' });
  const [err, setErr] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function submit(e) {
    e.preventDefault();
    try { await api('/api/karigars', { method: 'POST', body: f }); onSaved(); } catch (e2) { setErr(e2.message); }
  }
  return (
    <Modal show title="New karigar" onClose={onClose} footer={<><button className="btn btn-light" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="k-form">Save</button></>}>
      <form id="k-form" className="row g-3" onSubmit={submit}>
        <div className="col-12"><ErrorAlert error={err} /></div>
        <Field label="Name *" className="col-12"><input className="form-control" required value={f.name} onChange={set('name')} /></Field>
        <Field label="Phone"><input className="form-control" value={f.phone} onChange={set('phone')} /></Field>
        <Field label="GSTIN"><input className="form-control text-uppercase" value={f.gstin} onChange={set('gstin')} /></Field>
        <Field label="Speciality" className="col-12"><input className="form-control" value={f.speciality} onChange={set('speciality')} /></Field>
        <Field label="Address" className="col-12"><input className="form-control" value={f.address} onChange={set('address')} /></Field>
      </form>
    </Modal>
  );
}

function JobsTable() {
  const router = useRouter();
  const [status, setStatus] = useState('open');
  const { data, error, loading } = useApi(`/api/karigar-jobs?status=${status}`);
  return (
    <div className="card">
      <div className="card-body border-bottom py-2">
        <select className="form-select form-select-sm w-auto" value={status} onChange={(e) => setStatus(e.target.value)}><option value="open">Open jobs</option><option value="closed">Closed jobs</option><option value="">All jobs</option></select>
      </div>
      {loading && !data ? <Loading /> : error ? <ErrorAlert error={error} /> : data.length === 0 ? <Empty text="No jobs" /> : (
        <div className="table-responsive"><table className="table table-hover">
          <thead><tr><th>Job</th><th>Karigar</th><th>Lot</th><th>Finished purity</th><th className="text-end">Issued</th><th className="text-end">Fine issued</th><th className="text-end">Fine recd</th><th className="text-end">Wastage</th><th className="text-end">Balance owed</th><th className="text-end">Pcs</th><th>Status</th></tr></thead>
          <tbody>{data.map((j) => (
            <tr key={j.id} className="clickable" onClick={() => router.push(`/karigars/jobs/${j.id}`)}>
              <td className="fw-semibold">{j.job_no}<div className="small text-muted fw-normal">{j.description}</div></td>
              <td>{j.karigar_name}</td><td>{j.lot_no}</td><td>{j.purity}</td>
              <td className="text-end num">{formatWt(j.issued_wt)}</td><td className="text-end num">{formatWt(j.fine_issued)}</td>
              <td className="text-end num">{formatWt(j.fine_received)}</td><td className="text-end num">{formatWt(j.wastage_allowed)}</td>
              <td className="text-end num fw-semibold">{formatWt(j.balance)}</td><td className="text-end">{j.pieces}</td><td><StatusBadge status={j.status} /></td>
            </tr>))}</tbody>
        </table></div>
      )}
    </div>
  );
}

export default function KarigarsPage() {
  const router = useRouter();
  const [tab, setTab] = useState('karigars');
  const [adding, setAdding] = useState(false);
  const [issuing, setIssuing] = useState(false);
  const { data, error, loading, reload } = useApi('/api/karigars');
  return (
    <>
      <PageHeader title="Karigars & Job Work" subtitle="Issue fine gold from bullion lots, receive finished ornaments into stock" icon={Hammer}>
        <button className="btn btn-outline-primary btn-sm" onClick={() => setAdding(true)}><Plus size={16} /> Karigar</button>
        <button className="btn btn-primary btn-sm" onClick={() => setIssuing(true)}><Send size={16} /> Issue gold</button>
      </PageHeader>
      <Tabs tabs={[{ key: 'karigars', label: 'Karigars' }, { key: 'jobs', label: 'Jobs' }]} active={tab} onChange={setTab} />
      {tab === 'jobs' ? <JobsTable /> : (
        <div className="card">
          {loading && !data ? <Loading /> : error ? <ErrorAlert error={error} /> : data.length === 0 ? <Empty text="No karigars" /> : (
            <div className="table-responsive"><table className="table table-hover">
              <thead><tr><th>Karigar</th><th>Speciality</th><th>Phone</th><th className="text-end">Open jobs</th><th className="text-end">Fine issued</th><th className="text-end">Fine received</th><th className="text-end">Wastage allowed</th><th className="text-end">Balance owed</th><th /></tr></thead>
              <tbody>{data.map((k) => (
                <tr key={k.id} className="clickable" onClick={() => router.push(`/karigars/${k.id}`)}>
                  <td className="fw-semibold">{k.name}</td><td className="small">{k.speciality}</td><td>{k.phone}</td>
                  <td className="text-end">{k.open_jobs}</td><td className="text-end num">{formatWt(k.fine_issued)}</td><td className="text-end num">{formatWt(k.fine_received)}</td>
                  <td className="text-end num">{formatWt(k.wastage_allowed)}</td><td className="text-end num fw-semibold">{formatWt(k.balance)}</td>
                  <td><Link href={`/karigars/${k.id}`} onClick={(e) => e.stopPropagation()}>Ledger</Link></td>
                </tr>))}</tbody>
            </table></div>
          )}
        </div>
      )}
      {adding && <NewKarigar onClose={() => setAdding(false)} onSaved={() => { setAdding(false); reload(); }} />}
      {issuing && <IssueJobModal karigars={data || []} onClose={() => setIssuing(false)} onSaved={(j) => router.push(`/karigars/jobs/${j.id}`)} />}
    </>
  );
}
