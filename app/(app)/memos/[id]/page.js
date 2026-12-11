'use client';
import { use, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FileClock, Undo2, ShoppingCart, ArrowLeft } from 'lucide-react';
import { api, useApi, todayLocal } from '@/lib/client';
import { formatINR, formatWt, formatDate } from '@/lib/format';
import { PageHeader, Loading, ErrorAlert, StatusBadge } from '@/components/ui';

export default function MemoPage({ params }) {
  const { id } = use(params);
  const router = useRouter();
  const { data: m, error, loading, reload } = useApi(`/api/memos/${id}`);
  const [sel, setSel] = useState([]);
  const [err, setErr] = useState(null);
  if (loading && !m) return <Loading />;
  if (error) return <ErrorAlert error={error} />;
  const open = m.items.filter((i) => i.status === 'on_memo');
  const toggle = (iid) => setSel((s) => (s.includes(iid) ? s.filter((x) => x !== iid) : [...s, iid]));

  async function doReturn(ids) {
    setErr(null);
    try {
      await api(`/api/memos/${id}/return`, { method: 'POST', body: { memo_item_ids: ids, returned_on: todayLocal() } });
      setSel([]);
      reload();
    } catch (e) {
      setErr(e.message);
    }
  }
  function convert(ids) {
    const orn = m.items.filter((i) => ids.includes(i.id)).map((i) => i.ornament_id);
    router.push(`/sales/new?memo=${m.id}&customer=${m.customer_id}&ornaments=${orn.join(',')}`);
  }

  return (
    <>
      <PageHeader title={`Memo ${m.memo_no}`} subtitle={`${m.customer_name} · issued ${formatDate(m.issue_date)} · return by ${formatDate(m.due_date)}`} icon={FileClock}>
        <StatusBadge status={m.status} />{m.overdue && <StatusBadge status="overdue" />}
        <Link href="/memos" className="btn btn-light btn-sm"><ArrowLeft size={16} /> Memos</Link>
      </PageHeader>
      <ErrorAlert error={err} onClose={() => setErr(null)} />
      <div className="card">
        <div className="card-header d-flex align-items-center gap-2 flex-wrap">
          <span>Lines</span>
          {open.length > 0 && (
            <div className="ms-auto d-flex gap-2">
              <button className="btn btn-sm btn-outline-secondary" disabled={!sel.length} onClick={() => doReturn(sel)}><Undo2 size={14} /> Return selected</button>
              <button className="btn btn-sm btn-primary" disabled={!sel.length} onClick={() => convert(sel)}><ShoppingCart size={14} /> Convert selected to sale</button>
            </div>
          )}
        </div>
        <div className="table-responsive">
          <table className="table table-hover">
            <thead><tr><th /><th>Tag</th><th>HUID</th><th>Item</th><th>Purity</th><th className="text-end">Net wt</th><th className="text-end">Live price</th><th>Status</th><th /></tr></thead>
            <tbody>{m.items.map((i) => (
              <tr key={i.id}>
                <td>{i.status === 'on_memo' && <input type="checkbox" className="form-check-input" checked={sel.includes(i.id)} onChange={() => toggle(i.id)} />}</td>
                <td className="fw-semibold"><Link href={`/inventory/${i.ornament_id}`}>{i.tag_no}</Link></td>
                <td className="font-monospace small">{i.huid}</td>
                <td>{i.name || i.category}</td><td>{i.purity}</td>
                <td className="text-end num">{formatWt(i.net_wt)}</td>
                <td className="text-end num">{i.live_price ? formatINR(i.live_price) : '—'}</td>
                <td><StatusBadge status={i.status} />{i.invoice_no && <Link className="small ms-2" href={`/sales/${i.sale_id}`}>{i.invoice_no}</Link>}{i.closed_on && <div className="small text-muted">{formatDate(i.closed_on)}</div>}</td>
                <td className="text-end text-nowrap">{i.status === 'on_memo' && (<>
                  <button className="btn btn-sm btn-link" onClick={() => doReturn([i.id])}>Return</button>
                  <button className="btn btn-sm btn-link" onClick={() => convert([i.id])}>Sell</button>
                </>)}</td>
              </tr>))}</tbody>
          </table>
        </div>
      </div>
    </>
  );
}
