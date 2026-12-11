'use client';
import { use, useEffect } from 'react';
import { Printer } from 'lucide-react';
import { useApi } from '@/lib/client';
import { formatINR, formatDate } from '@/lib/format';
import { PURITY_FACTORS } from '@/lib/constants';
import './invoice.css';

const n2 = (v) => formatINR(v, { symbol: false });
const w3 = (v) => Number(v || 0).toFixed(3);

export default function InvoicePrint({ params }) {
  const { id } = use(params);
  const { data: s, error } = useApi(`/api/sales/${id}`);
  useEffect(() => {
    if (s) document.title = `Invoice ${s.invoice_no}`;
  }, [s]);
  if (error) return <div className="p-5 text-danger">{error}</div>;
  if (!s) return <div className="p-5 text-muted">Loading invoice…</div>;
  const { shop, customer: c } = s;
  const half = s.gst_rate / 2;
  const totWt = s.items.reduce((a, i) => a + i.net_wt, 0);

  return (
    <div className="invoice-page">
      <div className="no-print toolbar">
        <button className="btn btn-primary btn-sm" onClick={() => window.print()}><Printer size={14} /> Print / Save as PDF</button>
      </div>
      <div className="invoice">
        <div className="inv-head">
          <div>
            <div className="shop-name">{shop.name}</div>
            <div>{shop.address}</div>
            <div>Phone: {shop.phone} {shop.email && `· ${shop.email}`}</div>
            <div><b>GSTIN:</b> {shop.gstin} · <b>State:</b> {shop.state} ({shop.stateCode})</div>
            {shop.bisLicence && <div><b>BIS Hallmark licence:</b> {shop.bisLicence}</div>}
          </div>
          <div className="text-end">
            <div className="inv-title">TAX INVOICE</div>
            <div className="small">Original for recipient</div>
            <table className="meta">
              <tbody>
                <tr><td>Invoice no</td><td><b>{s.invoice_no}</b></td></tr>
                <tr><td>Date</td><td>{formatDate(s.sale_date)}</td></tr>
                <tr><td>Payment mode</td><td>{s.payment_mode === 'cash' ? 'Cash' : 'Online'}</td></tr>
                <tr><td>Place of supply</td><td>{s.place_of_supply}</td></tr>
                <tr><td>Reverse charge</td><td>No</td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="party">
          <div className="label">Bill to</div>
          <div className="fw-bold">{c.name}</div>
          <div>{c.address}</div>
          <div>{c.state} · Ph {c.phone}</div>
          <div>{c.gstin ? <><b>GSTIN:</b> {c.gstin} · </> : <>Unregistered · </>}{c.pan ? <><b>PAN:</b> {c.pan}</> : null}</div>
        </div>

        <table className="lines">
          <thead>
            <tr>
              <th>#</th><th>Description</th><th>HSN</th><th>HUID / BIS</th><th>Purity</th>
              <th className="r">Gross wt (g)</th><th className="r">Net wt (g)</th><th className="r">Rate/g</th>
              <th className="r">Gold value</th><th className="r">Making</th><th className="r">Stones</th><th className="r">Taxable</th>
            </tr>
          </thead>
          <tbody>
            {s.items.map((i, idx) => (
              <tr key={i.id}>
                <td>{idx + 1}</td>
                <td>{i.description}{i.making_type && <div className="sub">Making: {i.making_type === 'percent' ? `${i.making_value}% of gold` : i.making_type === 'per_gram' ? `₹${i.making_value}/g` : 'fixed'}</div>}</td>
                <td>{i.hsn}</td>
                <td>{i.huid ? <>{i.huid}<div className="sub">BIS {i.purity}{PURITY_FACTORS[i.purity] ? ` / ${Math.round(PURITY_FACTORS[i.purity] * 1000)}` : ''}</div></> : '—'}</td>
                <td>{i.purity}</td>
                <td className="r">{w3(i.gross_wt)}</td>
                <td className="r">{w3(i.net_wt)}</td>
                <td className="r">{n2(i.rate)}</td>
                <td className="r">{n2(i.gold_value)}</td>
                <td className="r">{n2(i.making_charge)}</td>
                <td className="r">{n2(i.stone_value)}</td>
                <td className="r">{n2(i.line_total)}</td>
              </tr>
            ))}
            <tr className="tot">
              <td colSpan={6} className="r">Total</td>
              <td className="r">{w3(totWt)}</td><td />
              <td className="r">{n2(s.gold_value)}</td><td className="r">{n2(s.making_total)}</td><td className="r">{n2(s.stone_total)}</td><td className="r">{n2(s.taxable_value)}</td>
            </tr>
          </tbody>
        </table>

        <div className="bottom">
          <div className="left">
            {s.old_gold.length > 0 && (
              <>
                <div className="label">Old gold received in exchange</div>
                <table className="lines small-t">
                  <thead><tr><th>Description</th><th className="r">Gross</th><th className="r">Touch</th><th className="r">Fine</th><th className="r">Rate</th><th className="r">Value</th></tr></thead>
                  <tbody>{s.old_gold.map((g) => <tr key={g.id}><td>{g.description}</td><td className="r">{w3(g.gross_wt)}</td><td className="r">{g.touch_pct}%</td><td className="r">{w3(g.fine_wt)}</td><td className="r">{n2(g.rate)}</td><td className="r">{n2(g.value)}</td></tr>)}</tbody>
                </table>
              </>
            )}
            <div className="label mt">Amount in words</div>
            <div className="words">{s.amount_in_words}</div>
            <div className="label mt">Bank details</div>
            <div>{shop.bank.name} · A/c {shop.bank.account} · IFSC {shop.bank.ifsc}</div>
            <div className="terms">
              Declaration: Goods sold are BIS hallmarked as per the HUID shown. Gold rates are as on the invoice date.
              Old gold is valued on fine weight and deducted after GST. Subject to local jurisdiction. E. &amp; O.E.
            </div>
          </div>
          <div className="right">
            <table className="sum">
              <tbody>
                <tr><td>Taxable value</td><td className="r">{n2(s.taxable_value)}</td></tr>
                {s.is_interstate ? (
                  <tr><td>IGST @ {s.gst_rate}%</td><td className="r">{n2(s.igst)}</td></tr>
                ) : (<>
                  <tr><td>CGST @ {half}%</td><td className="r">{n2(s.cgst)}</td></tr>
                  <tr><td>SGST @ {half}%</td><td className="r">{n2(s.sgst)}</td></tr>
                </>)}
                <tr className="b"><td>Invoice total</td><td className="r">{n2(s.invoice_total)}</td></tr>
                {s.old_gold_value > 0 && <tr><td>Less: old gold</td><td className="r">({n2(s.old_gold_value)})</td></tr>}
                <tr><td>Round off</td><td className="r">{n2(s.round_off)}</td></tr>
                <tr className="grand"><td>Net payable</td><td className="r">₹ {n2(s.net_payable)}</td></tr>
                <tr><td>Received</td><td className="r">{n2(s.paid_amount)}</td></tr>
                <tr><td>Balance</td><td className="r">{n2(s.balance)}</td></tr>
              </tbody>
            </table>
            <div className="sign">
              <div>For <b>{shop.name}</b></div>
              <div className="sigline">Authorised signatory</div>
            </div>
          </div>
        </div>
        <div className="foot">This is a computer-generated invoice.</div>
      </div>
    </div>
  );
}
