'use client';
import { useRouter } from 'next/navigation';
import { formatINR, formatWt } from '@/lib/format';
import { StatusBadge, Empty } from '@/components/ui';

export default function OrnamentTable({ rows }) {
  const router = useRouter();
  if (!rows.length) return <Empty text="No pieces match" />;
  return (
    <div className="table-responsive">
      <table className="table table-hover table-sm">
        <thead><tr><th>Tag</th><th>HUID</th><th>Item</th><th>Purity</th><th className="text-end">Gross</th><th className="text-end">Stone</th><th className="text-end">Net</th><th>Making</th><th className="text-end">Live price</th><th>Status</th></tr></thead>
        <tbody>
          {rows.map((o) => (
            <tr key={o.id} className="clickable" onClick={() => router.push(`/inventory/${o.id}`)}>
              <td className="fw-semibold">{o.tag_no}</td>
              <td className="small font-monospace">{o.huid}</td>
              <td>{o.name || o.category}<div className="small text-muted">{o.category}{o.source === 'karigar' ? ' · karigar' : ''}</div></td>
              <td><span className="badge text-bg-light">{o.purity}</span></td>
              <td className="text-end num">{formatWt(o.gross_wt, false)}</td>
              <td className="text-end num">{formatWt(o.stone_wt, false)}</td>
              <td className="text-end num fw-semibold">{formatWt(o.net_wt, false)}</td>
              <td className="small">{o.making_type === 'percent' ? `${o.making_value}%` : o.making_type === 'per_gram' ? `₹${o.making_value}/g` : formatINR(o.making_value)}</td>
              <td className="text-end num">{o.live_price ? formatINR(o.live_price) : '—'}</td>
              <td><StatusBadge status={o.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

