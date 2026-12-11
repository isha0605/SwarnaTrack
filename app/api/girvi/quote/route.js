import { z } from 'zod';
import db from '@/lib/db';
import { route, parseBody } from '@/lib/api';
import { valueItems } from '@/lib/services/girvi';
import { maxLtvPercent } from '@/lib/config';
import { maxPrincipal } from '@/lib/girvi';
import { round2 } from '@/lib/pricing';
import { PURITIES } from '@/lib/constants';
import { isValidDate } from '@/lib/dates';

const schema = z.object({
  date: z.string().refine(isValidDate),
  items: z.array(z.object({ purity: z.enum(PURITIES), net_wt: z.coerce.number().positive(), gross_wt: z.coerce.number().positive().optional() })).min(1),
});

/** Valuation preview for the "new loan" form. */
export const POST = route(async ({ req, user }) => {
  const { date, items } = await parseBody(req, schema);
  const valued = await valueItems(db, user.id, items.map((i) => ({ ...i, gross_wt: i.gross_wt ?? i.net_wt })), date);
  const valuation = round2(valued.reduce((a, i) => a + i.value, 0));
  return { items: valued, valuation, maxLtvPercent: maxLtvPercent(), maxPrincipal: maxPrincipal(valuation, maxLtvPercent()) };
});
