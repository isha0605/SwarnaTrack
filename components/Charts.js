'use client';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { formatINR, formatINRShort, formatWt } from '@/lib/format';

const GOLD = '#a8841a';
const AXIS = { fontSize: 12, fill: '#77746b' };

function Tip({ active, payload, label, kind }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="card shadow-sm px-3 py-2 small">
      <div className="fw-semibold">{label}</div>
      {kind === 'sales' ? (
        <>
          <div>{formatINR(p.amount)}</div>
          <div className="text-muted">{p.invoices} invoice{p.invoices === 1 ? '' : 's'}</div>
        </>
      ) : (
        <>
          <div>{formatWt(p.total_wt)} gross</div>
          <div className="text-muted">{formatWt(p.fine_wt)} fine · {formatINR(p.value)}</div>
        </>
      )}
    </div>
  );
}

export function SalesChart({ data }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ top: 10, right: 8, left: 0, bottom: 0 }} barCategoryGap="28%">
        <CartesianGrid vertical={false} stroke="#eeeae0" />
        <XAxis dataKey="label" tick={AXIS} axisLine={false} tickLine={false} />
        <YAxis tick={AXIS} axisLine={false} tickLine={false} tickFormatter={formatINRShort} width={70} />
        <Tooltip content={<Tip kind="sales" />} cursor={{ fill: 'rgba(201,162,39,.08)' }} />
        <Bar dataKey="amount" fill={GOLD} radius={[4, 4, 0, 0]} maxBarSize={44} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function PurityChart({ data }) {
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }} barCategoryGap="30%">
        <CartesianGrid horizontal={false} stroke="#eeeae0" />
        <XAxis type="number" tick={AXIS} axisLine={false} tickLine={false} tickFormatter={(v) => `${v} g`} />
        <YAxis type="category" dataKey="purity" tick={AXIS} axisLine={false} tickLine={false} width={40} />
        <Tooltip content={<Tip kind="stock" />} cursor={{ fill: 'rgba(201,162,39,.08)' }} />
        <Bar dataKey="total_wt" fill={GOLD} radius={[0, 4, 4, 0]} maxBarSize={22} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}
