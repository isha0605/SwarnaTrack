/** Zod schemas for every API body. */
import { z } from 'zod';
import { PURITIES, CATEGORIES, MAKING_TYPES, INDIAN_STATES } from './constants.js';
import { isValidDate } from './dates.js';
import { round3 } from './pricing.js';
import { badRequest } from './errors.js';

const date = z.string().refine(isValidDate, 'must be a valid date (YYYY-MM-DD)');
const optDate = z.union([date, z.literal(''), z.null()]).optional().transform((v) => v || null);
const id = z.coerce.number().int().positive();
const money = z.coerce.number().finite().nonnegative().max(1e11);
const posMoney = z.coerce.number().finite().positive().max(1e11);
const weight = z.coerce.number().finite().positive().max(1e6);
const optText = (max) => z.string().trim().max(max).optional().nullable().transform((v) => v || null);
const purity = z.enum(PURITIES);

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email().max(190),
  password: z.string().min(8, 'must be at least 8 characters').max(100),
  shop_name: optText(160),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(100),
});

export const ratesSchema = z.object({
  rate_date: date,
  rates: z
    .array(z.object({ purity, rate_per_gram: posMoney }))
    .min(1)
    .refine((a) => new Set(a.map((r) => r.purity)).size === a.length, 'each purity only once'),
});

const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PAN_RE = /^[A-Z]{5}\d{4}[A-Z]$/;

export const customerSchema = z.object({
  name: z.string().trim().min(2).max(160),
  phone: z.string().trim().regex(/^(\+91[- ]?)?[6-9]\d{9}$/, 'must be a valid Indian mobile number'),
  address: optText(255),
  state: z.enum(INDIAN_STATES),
  gstin: z.string().trim().toUpperCase().regex(GSTIN_RE, 'invalid GSTIN').optional().nullable().or(z.literal('')).transform((v) => v || null),
  pan: z.string().trim().toUpperCase().regex(PAN_RE, 'invalid PAN').optional().nullable().or(z.literal('')).transform((v) => v || null),
  // Accept a full 12-digit Aadhaar or just the last 4; only the last 4 are kept.
  aadhaar: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s-]/g, ''))
    .refine((v) => v === '' || /^\d{4}$/.test(v) || /^\d{12}$/.test(v), 'enter 12 digits or the last 4')
    .optional()
    .nullable()
    .transform((v) => (v ? v.slice(-4) : null)),
  customer_type: z.enum(['retail', 'retailer']).default('retail'),
});

export const ornamentSchema = z
  .object({
    tag_no: z.string().trim().toUpperCase().min(1).max(30),
    huid: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{6}$/, 'HUID must be 6 letters/digits'),
    name: optText(160),
    category: z.enum(CATEGORIES),
    purity,
    gross_wt: weight,
    stone_wt: z.coerce.number().finite().nonnegative().default(0),
    net_wt: weight,
    making_type: z.enum(MAKING_TYPES),
    making_value: money.default(0),
    stone_value: money.default(0),
  })
  .refine((o) => o.stone_wt < o.gross_wt, { path: ['stone_wt'], message: 'must be less than gross weight' })
  .refine((o) => Math.abs(round3(o.gross_wt - o.stone_wt) - round3(o.net_wt)) < 0.0005, {
    path: ['net_wt'],
    message: 'net weight must equal gross weight minus stone weight',
  })
  .refine((o) => o.making_type !== 'percent' || o.making_value <= 100, { path: ['making_value'], message: 'percent must be ≤ 100' });

export const bullionLotSchema = z.object({
  lot_no: z.string().trim().toUpperCase().min(1).max(40),
  supplier_name: z.string().trim().min(2).max(160),
  purity,
  total_wt: weight,
  cost_per_gram: posMoney,
  purchase_date: date,
  due_date: optDate,
  notes: optText(255),
});

export const bullionLotUpdateSchema = z.object({
  supplier_name: z.string().trim().min(2).max(160),
  due_date: optDate,
  notes: optText(255),
});

export const supplierPaymentSchema = z.object({
  amount: posMoney,
  paid_on: date,
  mode: z.enum(['cash', 'bank', 'upi', 'cheque', 'metal']).default('bank'),
  reference: optText(80),
});

const idList = z.array(id).min(1).refine((a) => new Set(a).size === a.length, 'duplicate items');

export const memoSchema = z
  .object({
    customer_id: id,
    issue_date: date,
    due_date: date,
    ornament_ids: idList,
    notes: optText(255),
  })
  .refine((m) => m.due_date >= m.issue_date, { path: ['due_date'], message: 'must be on or after issue date' });

export const memoReturnSchema = z.object({ memo_item_ids: idList, returned_on: optDate });

const saleItem = z.discriminatedUnion('type', [
  z.object({ type: z.literal('ornament'), ornament_id: id }),
  z.object({ type: z.literal('bullion'), lot_id: id, weight }),
]);

const oldGold = z.object({
  description: z.string().trim().min(1).max(200),
  gross_wt: weight,
  touch_pct: z.coerce.number().positive().max(100),
  rate: posMoney.optional(),
});

export const salePaymentSchema = z.object({
  amount: posMoney,
  paid_on: date,
  mode: z.enum(['cash', 'card', 'upi', 'bank', 'cheque']).default('cash'),
  reference: optText(80),
});

export const saleSchema = z.object({
  customer_id: id,
  sale_date: date,
  payment_mode: z.enum(['cash', 'online']),
  memo_id: id.optional().nullable(),
  items: z.array(saleItem).min(1, 'add at least one item'),
  old_gold: z.array(oldGold).default([]),
  payment: z
    .object({ amount: money, mode: z.enum(['cash', 'card', 'upi', 'bank', 'cheque']).default('cash'), reference: optText(80) })
    .optional()
    .nullable(),
  notes: optText(255),
});

export const karigarSchema = z.object({
  name: z.string().trim().min(2).max(160),
  phone: optText(20),
  address: optText(255),
  gstin: z.string().trim().toUpperCase().regex(GSTIN_RE, 'invalid GSTIN').optional().nullable().or(z.literal('')).transform((v) => v || null),
  speciality: optText(120),
});

export const karigarJobSchema = z.object({
  karigar_id: id,
  lot_id: id,
  purity, // purity of the finished ornaments the karigar will deliver
  job_no: z.string().trim().toUpperCase().max(40).optional().nullable().transform((v) => v || null),
  issue_date: date,
  due_date: optDate,
  issued_wt: weight,
  labour_rate: money,
  wastage_pct: z.coerce.number().min(0).max(20),
  description: optText(255),
});

export const karigarReceiptSchema = z
  .object({
    received_date: date,
    tag_no: z.string().trim().toUpperCase().min(1).max(30),
    huid: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{6}$/, 'HUID must be 6 letters/digits'),
    name: optText(160),
    category: z.enum(CATEGORIES),
    gross_wt: weight,
    stone_wt: z.coerce.number().finite().nonnegative().default(0),
    making_type: z.enum(MAKING_TYPES),
    making_value: money.default(0),
    stone_value: money.default(0),
  })
  .refine((o) => o.stone_wt < o.gross_wt, { path: ['stone_wt'], message: 'must be less than gross weight' });

export const girviLoanSchema = z.object({
  customer_id: id,
  start_date: date,
  principal: posMoney,
  interest_rate_pm: z.coerce.number().positive().max(5),
  items: z
    .array(
      z
        .object({
          description: z.string().trim().min(1).max(200),
          purity,
          gross_wt: weight,
          net_wt: weight,
        })
        .refine((i) => i.net_wt <= i.gross_wt, { path: ['net_wt'], message: 'cannot exceed gross weight' })
    )
    .min(1),
  notes: optText(255),
});

export const girviPaymentSchema = z.object({
  paid_on: date,
  amount: posMoney,
  mode: z.enum(['cash', 'upi', 'bank']).default('cash'),
});

export const girviReleaseSchema = z.object({
  paid_on: date,
  mode: z.enum(['cash', 'upi', 'bank']).default('cash'),
});

export const dateRangeSchema = z
  .object({ from: date, to: date })
  .refine((r) => r.from <= r.to, { path: ['to'], message: 'must be on or after from' });

/** Parse with a schema or throw a 400 HttpError listing the issues. */
export function validate(schema, data) {
  const r = schema.safeParse(data);
  if (!r.success) {
    const details = r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    const first = details[0];
    throw badRequest(first ? `${first.path ? `${first.path}: ` : ''}${first.message}` : 'Validation failed', details);
  }
  return r.data;
}
