import db from '@/lib/db';
import { route, notFound } from '@/lib/api';

export const GET = route(async ({ user }) => {
  const u = await db('users').where({ id: user.id }).first('id', 'name', 'email', 'shop_name');
  if (!u) throw notFound('User');
  return { user: u };
});
