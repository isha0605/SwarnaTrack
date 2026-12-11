/** Karigar (artisan) job-work ledger math - pure. */
import { round2, round3, fineWeight } from './pricing.js';
import { LABOUR_GST_RATE } from './constants.js';

/** Fine gold that comes back in one received ornament and the wastage allowed on it. */
export function receiptFine({ net_wt, purity, wastage_pct }) {
  const fine_wt = fineWeight(net_wt, purity);
  return { fine_wt, wastage_fine: round3((fine_wt * Number(wastage_pct || 0)) / 100) };
}

/**
 * Balance of fine gold the karigar still owes for a set of jobs.
 * balance = fine issued - fine received back - wastage allowed
 */
export function karigarBalance(jobs, receipts) {
  const fine_issued = round3(jobs.reduce((a, j) => a + Number(j.fine_issued), 0));
  const fine_received = round3(receipts.reduce((a, r) => a + Number(r.fine_wt), 0));
  const wastage_allowed = round3(receipts.reduce((a, r) => a + Number(r.wastage_fine), 0));
  return {
    fine_issued,
    fine_received,
    wastage_allowed,
    balance: round3(fine_issued - fine_received - wastage_allowed),
  };
}

export function labourBill(receipts, gstRate = LABOUR_GST_RATE) {
  const labour = round2(receipts.reduce((a, r) => a + Number(r.labour_amount), 0));
  const gst = round2((labour * gstRate) / 100);
  return { labour, gst_rate: gstRate, gst, total: round2(labour + gst) };
}
