import { describe, it, expect } from 'vitest';
import {
  round2, round3, fineWeight, netWeight, pickRate, makingCharge, ornamentPrice, bullionPrice,
  oldGoldLine, computeGst, computeSaleTotals, paymentStatus, isInterstate, hsnFor, purityFactor,
} from '../../lib/pricing.js';

describe('rounding', () => {
  it('rounds half away from zero without float drift', () => {
    expect(round2(1.005)).toBe(1.01);
    expect(round2(2.675)).toBe(2.68);
    expect(round3(0.1 + 0.2)).toBe(0.3);
    expect(round2(-1.005)).toBe(-1.01);
  });
});

describe('purity & weights', () => {
  it('uses the fixed purity factors', () => {
    expect(purityFactor('24K')).toBe(0.999);
    expect(purityFactor('22K')).toBe(0.916);
    expect(purityFactor('18K')).toBe(0.75);
    expect(purityFactor('14K')).toBe(0.585);
    expect(() => purityFactor('20K')).toThrow();
  });
  it('computes fine weight', () => {
    expect(fineWeight(10, '22K')).toBe(9.16);
    expect(fineWeight(12.345, '18K')).toBe(9.259);
  });
  it('validates net = gross - stone', () => {
    expect(netWeight(10.5, 0.25)).toBe(10.25);
    expect(netWeight(5, 0)).toBe(5);
    expect(netWeight(5, 5)).toBeNull();
    expect(netWeight(0, 0)).toBeNull();
    expect(netWeight(5, -1)).toBeNull();
  });
});

describe('pickRate', () => {
  const rates = [
    { rate_date: '2026-12-01', purity: '22K', rate_per_gram: 12000 },
    { rate_date: '2026-12-05', purity: '22K', rate_per_gram: 12100 },
    { rate_date: '2026-12-07', purity: '24K', rate_per_gram: 13300 },
    { rate_date: '2026-12-09', purity: '22K', rate_per_gram: 12250 },
  ];
  it('uses the latest rate on or before the date', () => {
    expect(pickRate(rates, '22K', '2026-12-06')).toBe(12100);
    expect(pickRate(rates, '22K', '2026-12-05')).toBe(12100);
    expect(pickRate(rates, '22K', '2026-12-31')).toBe(12250);
  });
  it('returns null when there is no earlier rate', () => {
    expect(pickRate(rates, '22K', '2026-11-30')).toBeNull();
    expect(pickRate(rates, '18K', '2026-12-31')).toBeNull();
  });
});

describe('making charges and ornament price', () => {
  it('per gram', () => {
    expect(makingCharge({ making_type: 'per_gram', making_value: 450, net_wt: 10.25 })).toBe(4612.5);
  });
  it('percent of gold value', () => {
    expect(makingCharge({ making_type: 'percent', making_value: 12, gold_value: 100000 })).toBe(12000);
  });
  it('fixed', () => {
    expect(makingCharge({ making_type: 'fixed', making_value: 1500 })).toBe(1500);
  });
  it('price = net x rate + making + stone', () => {
    const p = ornamentPrice(
      { net_wt: 10.25, making_type: 'per_gram', making_value: 450, stone_value: 2000 },
      12000
    );
    expect(p.gold_value).toBe(123000);
    expect(p.making_charge).toBe(4612.5);
    expect(p.total).toBe(129612.5);
  });
  it('bullion has no making', () => {
    expect(bullionPrice(5.5, 13000)).toMatchObject({ gold_value: 71500, making_charge: 0, total: 71500 });
  });
});

describe('GST', () => {
  it('splits CGST/SGST intra-state', () => {
    expect(computeGst(100000, 3, false)).toEqual({ cgst: 1500, sgst: 1500, igst: 0, total: 3000 });
  });
  it('keeps odd paise in SGST so the halves always add up', () => {
    const g = computeGst(100.33, 3, false);
    expect(g.total).toBe(3.01);
    expect(round2(g.cgst + g.sgst)).toBe(3.01);
  });
  it('uses IGST inter-state', () => {
    expect(computeGst(100000, 3, true)).toEqual({ cgst: 0, sgst: 0, igst: 3000, total: 3000 });
  });
  it('detects inter-state by customer state', () => {
    expect(isInterstate('Gujarat', 'Maharashtra')).toBe(true);
    expect(isInterstate(' maharashtra ', 'Maharashtra')).toBe(false);
  });
  it('HSN codes', () => {
    expect(hsnFor('ornament')).toBe('7113');
    expect(hsnFor('bullion')).toBe('7108');
  });
});

describe('old gold & sale totals', () => {
  it('old gold fine = gross x touch', () => {
    expect(oldGoldLine({ gross_wt: 10, touch_pct: 91.6, rate: 13000 })).toEqual({ fine_wt: 9.16, value: 119080 });
  });
  it('GST on full taxable value, old gold deducted after GST, rounded to rupee', () => {
    const lines = [
      { gold_value: 123000, making_charge: 4612.5, stone_value: 2000 },
      { gold_value: 26000.33, making_charge: 0, stone_value: 0 },
    ];
    const t = computeSaleTotals({ lines, oldGold: [{ value: 50000.1 }], gstRate: 3, interstate: false });
    expect(t.taxable_value).toBe(155612.83);
    expect(t.gst_total).toBe(4668.38);
    expect(t.cgst + t.sgst).toBeCloseTo(4668.38, 2);
    expect(t.invoice_total).toBe(160281.21);
    expect(t.old_gold_value).toBe(50000.1);
    expect(t.net_payable).toBe(110281);
    expect(t.round_off).toBe(-0.11);
  });
  it('rounds up when paise >= 50', () => {
    const t = computeSaleTotals({ lines: [{ gold_value: 1000.5, making_charge: 0, stone_value: 0 }], gstRate: 3, interstate: true });
    // 1000.50 + 30.02 = 1030.52 -> 1031
    expect(t.igst).toBe(30.02);
    expect(t.net_payable).toBe(1031);
    expect(t.round_off).toBe(0.48);
  });
});

describe('payment status', () => {
  it('unpaid / partial / paid', () => {
    expect(paymentStatus(1000, 0)).toBe('unpaid');
    expect(paymentStatus(1000, 400)).toBe('partial');
    expect(paymentStatus(1000, 1000)).toBe('paid');
  });
});
