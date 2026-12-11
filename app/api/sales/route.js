import db from '@/lib/db';
import { route, parseBody, searchParams, created } from '@/lib/api';
import { saleSchema } from '@/lib/validators';
import { listSales, createSale } from '@/lib/services/sales';
import { gstRate, shopConfig } from '@/lib/config';

export const GET = route(async ({ req, user }) => listSales(db, user.id, searchParams(req)));
export const POST = route(async ({ req, user }) => {
  const input = await parseBody(req, saleSchema);
  return created(await createSale(db, user.id, input, { gstRate: gstRate(), shopState: shopConfig().state }));
});
