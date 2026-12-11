import db from '@/lib/db';
import { route, searchParams } from '@/lib/api';
import { inventoryMatrix } from '@/lib/services/ornaments';

export const GET = route(async ({ req, user }) => {
  const { include_memo } = searchParams(req);
  const statuses = include_memo === '1' ? ['in_stock', 'on_memo'] : ['in_stock'];
  return { statuses, cells: await inventoryMatrix(db, user.id, { statuses }) };
});
