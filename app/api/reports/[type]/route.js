import db from '@/lib/db';
import { route, searchParams, parseWith, notFound } from '@/lib/api';
import { dateRangeSchema } from '@/lib/validators';
import { salesRegister, stockRegister, karigarLedgerReport } from '@/lib/services/reports';
import { shopConfig } from '@/lib/config';

const BUILDERS = { sales: salesRegister, stock: stockRegister, karigar: karigarLedgerReport };
const NAMES = { sales: 'Sales-Register', stock: 'Stock-Register', karigar: 'Karigar-Ledger' };

export const GET = route(async ({ req, user, params }) => {
  const build = BUILDERS[params.type];
  if (!build) throw notFound('Report');
  const range = parseWith(dateRangeSchema, searchParams(req));
  const buf = await build(db, user.id, range, shopConfig());
  return new Response(buf, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${NAMES[params.type]}_${range.from}_to_${range.to}.xlsx"`,
      'Cache-Control': 'no-store',
    },
  });
});
