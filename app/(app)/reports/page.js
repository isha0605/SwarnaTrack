'use client';
import { useState } from 'react';
import { FileSpreadsheet, Download } from 'lucide-react';
import { todayLocal } from '@/lib/client';
import { PageHeader, Field } from '@/components/ui';

const REPORTS = [
  { type: 'sales', title: 'Sales register', text: 'Every invoice with taxable value, CGST/SGST/IGST, old-gold deduction, round-off, received and balance — plus a line-item sheet with HSN, HUID and weights.' },
  { type: 'stock', title: 'Stock register', text: 'All ornaments in stock or on memo with weights and live value, bullion lots with remaining weight and supplier payment, and stock sold in the period.' },
  { type: 'karigar', title: 'Karigar ledger', text: 'Jobs issued in the period: fine gold issued, received back, wastage allowed, balance owed, labour and 5% GST — plus every ornament received.' },
];

export default function ReportsPage() {
  const today = todayLocal();
  const fyStartYear = Number(today.slice(5, 7)) >= 4 ? Number(today.slice(0, 4)) : Number(today.slice(0, 4)) - 1;
  const [from, setFrom] = useState(`${fyStartYear}-04-01`);
  const [to, setTo] = useState(today);
  return (
    <>
      <PageHeader title="Reports" subtitle="Excel (.xlsx) exports for a date range — defaults to the current financial year" icon={FileSpreadsheet} />
      <div className="card mb-3"><div className="card-body row g-3">
        <Field label="From" className="col-md-3"><input type="date" className="form-control" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="To" className="col-md-3"><input type="date" className="form-control" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
      </div></div>
      <div className="row g-3">
        {REPORTS.map((r) => (
          <div className="col-lg-4" key={r.type}>
            <div className="card h-100"><div className="card-body d-flex flex-column">
              <h2 className="h6 d-flex align-items-center gap-2"><FileSpreadsheet size={18} className="text-success" /> {r.title}</h2>
              <p className="small text-muted flex-grow-1">{r.text}</p>
              <a className="btn btn-primary btn-sm align-self-start" href={`/api/reports/${r.type}?from=${from}&to=${to}`}><Download size={14} /> Download .xlsx</a>
            </div></div>
          </div>
        ))}
      </div>
    </>
  );
}
