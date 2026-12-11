import db from '@/lib/db';
import { route } from '@/lib/api';
import { dashboard } from '@/lib/services/dashboard';

export const GET = route(async ({ user }) => {
  const d = await dashboard(db, user.id);
  return { ...d, rates: { ...d.rates } };
});
