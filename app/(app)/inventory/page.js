'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Gem, Plus, Search } from 'lucide-react';
import { useApi } from '@/lib/client';
import { CATEGORIES, PURITIES } from '@/lib/constants';
import { formatINR, formatWt } from '@/lib/format';
import { PageHeader, Loading, ErrorAlert, Tabs, Empty } from '@/components/ui';
import OrnamentTable from '@/components/OrnamentTable';

function Matrix() {
  const router = useRouter();
  const [memo, setMemo] = useState(false);
  const { data, error, loading } = useApi(`/api/ornaments/matrix${memo ? '?include_memo=1' : ''}`);
  if (loading && !data) return <Loading />;
  if (error) return <ErrorAlert error={error} />;
  const cell = (p, c) => data.cells.find((x) => x.purity === p && x.category === c);
  const cats = CATEGORIES.filter((c) => data.cells.some((x) => x.category === c));
  const max = Math.max(1, ...data.cells.map((c) => c.net_wt));
  const rowTot = (p) => data.cells.filter((x) => x.purity === p).reduce((a, x) => ({ w: a.w + x.net_wt, n: a.n + x.pieces }), { w: 0, n: 0 });
  const colTot = (c) => data.cells.filter((x) => x.category === c).reduce((a, x) => ({ w: a.w + x.net_wt, n: a.n + x.pieces }), { w: 0, n: 0 });
  const all = data.cells.reduce((a, x) => ({ w: a.w + x.net_wt, n: a.n + x.pieces }), { w: 0, n: 0 });
  const go = (p, c) => router.push(`/inventory/cell?purity=${p}&category=${encodeURIComponent(c)}${memo ? '&include_memo=1' : ''}`);

  return (
    <div className="card">
      <div className="card-header d-flex justify-content-between align-items-center">
        <span>Net weight by purity × category <span className="text-muted fw-normal small">— click a cell to see the pieces</span></span>
        <div className="form-check form-switch small mb-0">
          <input id="incmemo" className="form-check-input" type="checkbox" checked={memo} onChange={(e) => setMemo(e.target.checked)} />
          <label className="form-check-label" htmlFor="incmemo">Include items on memo</label>
        </div>
      </div>
      {cats.length === 0 ? <Empty text="No stock" /> : (
        <div className="table-responsive">
          <table className="table table-bordered matrix mb-0">
            <thead><tr><th>Purity</th>{cats.map((c) => <th key={c} className="text-center">{c}</th>)}<th className="text-center">Total</th></tr></thead>
            <tbody>
              {PURITIES.map((p) => (
                <tr key={p}>
                  <th className="bg-light">{p}</th>
                  {cats.map((c) => {
                    const x = cell(p, c);
                    if (!x) return <td key={c} className="empty">—</td>;
                    const a = 0.06 + 0.34 * (x.net_wt / max);
                    return (
                      <td key={c} className="cell" style={{ background: `rgba(201,162,39,${a.toFixed(2)})` }} onClick={() => go(p, c)} title={`${x.pieces} pcs · gross ${formatWt(x.gross_wt)}`}>
                        <div className="w">{formatWt(x.net_wt)}</div>
                        <div className="c">{x.pieces} pcs</div>
                      </td>
                    );
                  })}
                  <td className="text-center bg-light"><div className="fw-semibold num">{formatWt(rowTot(p).w)}</div><div className="small text-muted">{rowTot(p).n} pcs</div></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-light">
                <th>Total</th>
                {cats.map((c) => <td key={c} className="text-center"><div className="fw-semibold num">{formatWt(colTot(c).w)}</div><div className="small text-muted">{colTot(c).n} pcs</div></td>)}
                <td className="text-center"><div className="fw-bold num">{formatWt(all.w)}</div><div className="small text-muted">{all.n} pcs</div></td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}

function List() {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('in_stock');
  const [purity, setPurity] = useState('');
  const [category, setCategory] = useState('');
  const qs = new URLSearchParams({ q, status, purity, category }).toString();
  const { data, error, loading } = useApi(`/api/ornaments?${qs}`);
  return (
    <div className="card">
      <div className="card-body border-bottom py-2 d-flex flex-wrap gap-2">
        <div className="input-group input-group-sm" style={{ maxWidth: 260 }}>
          <span className="input-group-text"><Search size={14} /></span>
          <input className="form-control" placeholder="Tag, HUID or name" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="form-select form-select-sm w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option><option value="in_stock">In stock</option><option value="on_memo">On memo</option><option value="sold">Sold</option>
        </select>
        <select className="form-select form-select-sm w-auto" value={purity} onChange={(e) => setPurity(e.target.value)}>
          <option value="">All purities</option>{PURITIES.map((p) => <option key={p}>{p}</option>)}
        </select>
        <select className="form-select form-select-sm w-auto" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>{CATEGORIES.map((p) => <option key={p}>{p}</option>)}
        </select>
        {data && <span className="ms-auto small text-muted align-self-center">{data.length} piece(s) · {formatWt(data.reduce((a, o) => a + o.net_wt, 0))} net</span>}
      </div>
      {loading && !data ? <Loading /> : error ? <ErrorAlert error={error} /> : <OrnamentTable rows={data} />}
    </div>
  );
}

export default function InventoryPage() {
  const [tab, setTab] = useState('matrix');
  return (
    <>
      <PageHeader title="Ornament Inventory" subtitle="Live price = net wt × today's rate + making + stones" icon={Gem}>
        <Link href="/inventory/new" className="btn btn-primary btn-sm"><Plus size={16} /> Add ornament</Link>
      </PageHeader>
      <Tabs tabs={[{ key: 'matrix', label: 'Stock matrix' }, { key: 'list', label: 'All pieces' }]} active={tab} onChange={setTab} />
      {tab === 'matrix' ? <Matrix /> : <List />}
    </>
  );
}
