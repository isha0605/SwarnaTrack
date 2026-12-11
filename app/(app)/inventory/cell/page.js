'use client';
import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Gem, ArrowLeft } from 'lucide-react';
import { useApi } from '@/lib/client';
import { formatINR, formatWt } from '@/lib/format';
import { PageHeader, Loading, ErrorAlert, StatCard } from '@/components/ui';
import OrnamentTable from '@/components/OrnamentTable';

function Cell() {
  const sp = useSearchParams();
  const purity = sp.get('purity');
  const category = sp.get('category');
  const status = sp.get('include_memo') === '1' ? 'in_stock,on_memo' : 'in_stock';
  const { data, error, loading } = useApi(`/api/ornaments?${new URLSearchParams({ purity, category, status })}`);
  const tot = (k) => (data || []).reduce((a, o) => a + Number(o[k] || 0), 0);
  return (
    <>
      <PageHeader title={`${purity} · ${category}`} subtitle="Drill-down from the stock matrix" icon={Gem}>
        <Link href="/inventory" className="btn btn-light btn-sm"><ArrowLeft size={16} /> Back to matrix</Link>
      </PageHeader>
      {loading && !data ? <Loading /> : error ? <ErrorAlert error={error} /> : (
        <>
          <div className="row g-3 mb-3">
            <div className="col-md-3"><StatCard label="Pieces" value={data.length} /></div>
            <div className="col-md-3"><StatCard label="Gross weight" value={formatWt(tot('gross_wt'))} /></div>
            <div className="col-md-3"><StatCard label="Net weight" value={formatWt(tot('net_wt'))} /></div>
            <div className="col-md-3"><StatCard label="Live value" value={formatINR(tot('live_price'))} tone="green" /></div>
          </div>
          <div className="card"><OrnamentTable rows={data} /></div>
        </>
      )}
    </>
  );
}

export default function CellPage() {
  return <Suspense fallback={<Loading />}><Cell /></Suspense>;
}
