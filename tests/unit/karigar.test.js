import { describe, it, expect } from 'vitest';
import { receiptFine, karigarBalance, labourBill } from '../../lib/karigar.js';

describe('karigar ledger', () => {
  it('fine received = net x purity, wastage on fine', () => {
    expect(receiptFine({ net_wt: 20, purity: '22K', wastage_pct: 2 })).toEqual({ fine_wt: 18.32, wastage_fine: 0.366 });
  });
  it('balance = issued - received - wastage', () => {
    const jobs = [{ fine_issued: 49.95 }];
    const r1 = { ...receiptFine({ net_wt: 20, purity: '22K', wastage_pct: 2 }), labour_amount: 7000 };
    const r2 = { ...receiptFine({ net_wt: 25, purity: '22K', wastage_pct: 2 }), labour_amount: 8750 };
    const b = karigarBalance(jobs, [r1, r2]);
    expect(b.fine_received).toBe(41.22);
    expect(b.wastage_allowed).toBe(0.824);
    expect(b.balance).toBe(7.906);
  });
  it('labour bill with 5% GST', () => {
    expect(labourBill([{ labour_amount: 7000 }, { labour_amount: 8750 }])).toEqual({ labour: 15750, gst_rate: 5, gst: 787.5, total: 16537.5 });
  });
});
