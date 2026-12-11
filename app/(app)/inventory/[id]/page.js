'use client';
import { use, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Gem, Trash2, ArrowLeft } from 'lucide-react';
import { api, useApi } from '@/lib/client';
import { PageHeader, Loading, ErrorAlert, StatusBadge } from '@/components/ui';
import OrnamentForm from '@/components/OrnamentForm';

export default function OrnamentPage({ params }) {
  const { id } = use(params);
  const router = useRouter();
  const { data, error, loading, setData } = useApi(`/api/ornaments/${id}`);
  const [err, setErr] = useState(null);
  const [saved, setSaved] = useState(false);
  if (loading && !data) return <Loading />;
  if (error) return <ErrorAlert error={error} />;

  async function remove() {
    if (!confirm('Delete this piece?')) return;
    try {
      await api(`/api/ornaments/${id}`, { method: 'DELETE' });
      router.push('/inventory');
    } catch (e) {
      setErr(e.message);
    }
  }

  return (
    <>
      <PageHeader title={`${data.tag_no} — ${data.name || data.category}`} subtitle={`HUID ${data.huid} · source: ${data.source}`} icon={Gem}>
        <StatusBadge status={data.status} />
        <Link href="/inventory" className="btn btn-light btn-sm"><ArrowLeft size={16} /> Inventory</Link>
        {data.status === 'in_stock' && <Link href={`/sales/new?ornament=${data.id}`} className="btn btn-primary btn-sm">Sell</Link>}
        {data.status === 'in_stock' && <button className="btn btn-outline-danger btn-sm" onClick={remove}><Trash2 size={14} /></button>}
      </PageHeader>
      <ErrorAlert error={err} onClose={() => setErr(null)} />
      {saved && <div className="alert alert-success py-2">Saved.</div>}
      {data.status !== 'in_stock' && <div className="alert alert-info py-2 small">This piece is {data.status.replace('_', ' ')} and cannot be edited.</div>}
      <div className="card"><div className="card-body">
        <OrnamentForm key={data.updated_at} ornament={data} readOnly={data.status !== 'in_stock'} onSaved={(o) => { setData(o); setSaved(true); }} />
      </div></div>
    </>
  );
}
